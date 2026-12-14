import { Highlight } from '@openstax/highlighter';
import { HighlightColorEnum } from '@openstax/highlighter/dist/api';
import { HTMLElement, HTMLTextAreaElement } from '@openstax/types/lib.dom';
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import createTestStore from '../../../../test/createTestStore';
import { book, page } from '../../../../test/mocks/archiveLoader';
import createMockHighlight from '../../../../test/mocks/highlight';
import { mockCmsBook } from '../../../../test/mocks/osWebLoader';
import { testAccountsUser } from '../../../../test/mocks/userLoader';
import TestContainer from '../../../../test/TestContainer';
import { dispatchKeyDownEvent } from '../../../../test/reactutils';
import OnEsc from '../../../components/OnEsc';
import { receiveUser } from '../../../auth/actions';
import { formatUser } from '../../../auth/utils';
import { ConfirmationToastProvider } from '../../components/ConfirmationToast';
import { receiveBook, receivePage } from '../../actions';
import { highlightStyles } from '../../constants';
import { formatBookData } from '../../utils';
import { assertDocument } from '../../../utils';
import { focusHighlight, receiveHighlights } from '../actions';
import * as selectHighlights from '../selectors';
import { HighlightData } from '../types';
import Card from './Card';

// Renders the real Card with its real children and reports which of the card's views is on screen.
type View = 'nothing' | 'note' | 'login' | 'createPrompt' | 'editor';

const viewOf = (container: HTMLElement): View => {
  if (container.querySelector('.display-note')) {
    return 'note';
  }
  if (container.querySelector('[data-analytics-region="highlighting-login"]')) {
    return 'login';
  }
  if (container.querySelector('form[data-analytics-region="edit-note"]')) {
    return 'editor';
  }
  if (container.querySelector('[data-testid="card"] button')) {
    return 'createPrompt';
  }
  return 'nothing';
};

describe('Card views', () => {
  const style = highlightStyles[0].label;
  let container: HTMLElement;

  beforeEach(() => {
    container = assertDocument().createElement('div');
    assertDocument().body.appendChild(container);
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
  });

  const render = ({
    data,
    isNewSelection = false,
    active,
    loggedIn,
    shouldFocusCard = false,
  }: {
    data?: Partial<HighlightData>;
    isNewSelection?: boolean;
    active: boolean;
    loggedIn: boolean;
    shouldFocusCard?: boolean;
  }) => {
    const store = createTestStore();
    const highlight = createMockHighlight('asdf');
    highlight.elements = isNewSelection ? [] : [assertDocument().createElement('span')];
    // A real highlight reports the colour it was given, which stops the note's focus handler from re-running.
    highlight.getStyle.mockReturnValue(data?.color as string);
    highlight.setStyle.mockImplementation((color: string) => highlight.getStyle.mockReturnValue(color));
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...page, references: []}));
    if (loggedIn) {
      store.dispatch(receiveUser(formatUser(testAccountsUser)));
    }
    if (data) {
      store.dispatch(receiveHighlights({
        highlights: [{ id: highlight.id, ...data }] as HighlightData[],
        pageId: '123',
      }));
    }
    if (active) {
      store.dispatch(focusHighlight(highlight.id));
    }
    const draw = (focusCard: boolean) => act(() => {
      ReactDOM.render(
        <TestContainer store={store}>
          <ConfirmationToastProvider>
            <OnEsc />
            <Card
              blur={jest.fn()}
              highlight={highlight as unknown as Highlight}
              highlightOffsets={{ top: 0, bottom: 0 }}
              onHeightChange={jest.fn()}
              shouldFocusCard={focusCard}
            />
          </ConfirmationToastProvider>
        </TestContainer>,
        container
      );
    });
    draw(shouldFocusCard);
    return { store, highlight, draw };
  };

  const chooseEdit = () => {
    act(() => {
      (container.querySelector('[data-testid="dot-menu-toggle"]') as HTMLElement | null)?.click();
    });
    act(() => {
      (container.querySelector('button[aria-label="Edit highlighted text"]') as HTMLElement | null)?.click();
    });
  };

  const cases: Array<[string, Parameters<typeof render>[0], View]> = [
    ['logged out, new selection', { isNewSelection: true, active: true, loggedIn: false }, 'login'],
    ['logged out, new selection not focused', { isNewSelection: true, active: false, loggedIn: false }, 'nothing'],
    ['logged in, new selection', { isNewSelection: true, active: true, loggedIn: true }, 'createPrompt'],
    [
      'logged in, new selection, card asked to take focus',
      { isNewSelection: true, active: true, loggedIn: true, shouldFocusCard: true },
      'editor',
    ],
    ['logged in, new selection not focused', { isNewSelection: true, active: false, loggedIn: true }, 'nothing'],
    ['logged in, highlight without a note', { data: { color: style }, active: true, loggedIn: true }, 'createPrompt'],
    [
      'logged in, highlight without a note, card asked to take focus',
      { data: { color: style }, active: true, loggedIn: true, shouldFocusCard: true },
      'editor',
    ],
    [
      'logged in, highlight without a note not focused',
      { data: { color: style }, active: false, loggedIn: true },
      'nothing',
    ],
    ['logged out, highlight without a note', { data: { color: style }, active: true, loggedIn: false }, 'login'],
    [
      'logged in, highlight with a note',
      { data: { annotation: 'adsf', color: style }, active: true, loggedIn: true },
      'note',
    ],
    [
      'logged in, highlight with a note not focused',
      { data: { annotation: 'adsf', color: style }, active: false, loggedIn: true },
      'note',
    ],
    [
      'logged in, note with an unknown colour',
      { data: { annotation: 'adsf', color: 'asdfasdfadsf' as HighlightColorEnum }, active: true, loggedIn: true },
      'editor',
    ],
    [
      'logged in, note with an unknown colour not focused',
      { data: { annotation: 'adsf', color: 'asdfasdfadsf' as HighlightColorEnum }, active: false, loggedIn: true },
      'nothing',
    ],
  ];

  cases.forEach(([name, options, expected]) => {
    it(`shows ${expected} when ${name}`, () => {
      render(options);

      expect(viewOf(container)).toBe(expected);
    });
  });

  it('opens the edit form from the note and returns to the note on Cancel', () => {
    render({ data: { annotation: 'adsf', color: style }, active: true, loggedIn: true });
    expect(viewOf(container)).toBe('note');

    chooseEdit();
    expect(viewOf(container)).toBe('editor');

    act(() => {
      (container.querySelector('[data-testid="cancel"]') as HTMLElement | null)?.click();
    });
    expect(viewOf(container)).toBe('note');
  });

  it('Escape on the delete confirmation closes it and returns focus to the note being edited', () => {
    render({ data: { annotation: 'adsf', color: style }, active: true, loggedIn: true });
    chooseEdit();

    const textarea = container.querySelector('textarea') as HTMLTextAreaElement;
    textarea.value = '';
    act(() => { Simulate.change(textarea); });
    act(() => {
      (container.querySelector('[data-testid="save"]') as HTMLElement | null)?.click();
    });
    expect(container.querySelector('[data-testid="confirm-delete"]')).not.toBeNull();

    act(() => { dispatchKeyDownEvent({ key: 'Escape' }); });

    expect(container.querySelector('[data-testid="confirm-delete"]')).toBeNull();
    expect(viewOf(container)).toBe('editor');
    expect(textarea.value).toBe('adsf');
    expect(assertDocument().activeElement).toBe(textarea);
  });

  it('Cancel on the delete confirmation returns focus to the note being edited', () => {
    render({ data: { annotation: 'adsf', color: style }, active: true, loggedIn: true });
    chooseEdit();

    const textarea = container.querySelector('textarea') as HTMLTextAreaElement;
    textarea.value = '';
    act(() => { Simulate.change(textarea); });
    act(() => {
      (container.querySelector('[data-testid="save"]') as HTMLElement | null)?.click();
    });
    act(() => {
      (container.querySelector('[data-testid="confirm-delete"] [data-testid="cancel"]') as HTMLElement | null)?.click();
    });

    expect(container.querySelector('[data-testid="confirm-delete"]')).toBeNull();
    expect(assertDocument().activeElement).toBe(textarea);
  });

  it('keeps the typed note and the unsaved flag when focus leaves the card', () => {
    const { store, draw } = render({ data: { color: style }, active: true, loggedIn: true, shouldFocusCard: true });
    const textarea = container.querySelector('textarea') as HTMLTextAreaElement;
    textarea.value = 'a new note';
    act(() => { Simulate.change(textarea); });
    expect(selectHighlights.hasUnsavedHighlight(store.getState())).toBe(true);

    draw(false);

    expect(viewOf(container)).toBe('editor');
    expect((container.querySelector('textarea') as HTMLTextAreaElement).value).toBe('a new note');
    expect(selectHighlights.hasUnsavedHighlight(store.getState())).toBe(true);
  });

  it('returns to the create prompt when focus leaves a card that has no unsaved note', () => {
    const { draw } = render({ data: { color: style }, active: true, loggedIn: true, shouldFocusCard: true });
    expect(viewOf(container)).toBe('editor');

    draw(false);

    expect(viewOf(container)).toBe('createPrompt');
  });

  it('shows the note again when the highlight loses focus while it is being edited', () => {
    const { store } = render({ data: { annotation: 'adsf', color: style }, active: true, loggedIn: true });
    chooseEdit();
    expect(viewOf(container)).toBe('editor');

    act(() => {
      store.dispatch(focusHighlight('another-highlight'));
    });

    expect(viewOf(container)).toBe('note');
  });
});
