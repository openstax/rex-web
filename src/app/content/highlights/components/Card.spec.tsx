import { Highlight } from '@openstax/highlighter';
import { HighlightColorEnum } from '@openstax/highlighter/dist/api';
import { NewHighlightSourceTypeEnum } from '@openstax/highlighter/dist/api';
import { HTMLElement } from '@openstax/types/lib.dom';
import React from 'react';
import renderer from 'react-test-renderer';
import createTestStore from '../../../../test/createTestStore';
import { book, page } from '../../../../test/mocks/archiveLoader';
import createMockHighlight from '../../../../test/mocks/highlight';
import { mockCmsBook } from '../../../../test/mocks/osWebLoader';
import TestContainer from '../../../../test/TestContainer';
import * as domUtils from '../../../domUtils';
import { Store } from '../../../types';
import { assertDocument } from '../../../utils';
import { assertWindow } from '../../../utils/browser-assertions';
import { openToc, receiveBook, receivePage } from '../../actions';
import { highlightStyles } from '../../constants';
import { requestSearch } from '../../search/actions';
import { formatBookData } from '../../utils';
import {
  createHighlight,
  focusHighlight,
  receiveHighlights,
  requestDeleteHighlight,
  setAnnotationChangesPending,
} from '../actions';
import { highlightLocationFilters } from '../selectors';
import { HighlightData } from '../types';
import { getHighlightLocationFilterForPage } from '../utils';
import Card, { CardProps } from './Card';
import DisplayNote from './DisplayNote';
import EditCard from './EditCard';
import showConfirmation from './utils/showConfirmation';
import * as cardUtils from './cardUtils';
import { ConfirmationToastProvider } from '../../components/ConfirmationToast';
import ReactDOM from 'react-dom';


jest.mock('./DisplayNote', () => (jest as any).requireActual('react').forwardRef(
  (props: any, ref: any) => <div ref={ref} mock-display-note {...props} />
));
const mockEditFocusRequests: boolean[] = [];
jest.mock('./EditCard', () => (jest as any).requireActual('react').forwardRef(
  (props: any, ref: any) => {
    mockEditFocusRequests.push(props.shouldFocusCard);
    return <div ref={ref} mock-edit {...props} />;
  }
));
jest.mock('./utils/showConfirmation', () => jest.fn(() => new Promise((res) => res(true))));

describe('Card', () => {
  let store: Store;
  let dispatch: jest.SpyInstance;
  let highlight: ReturnType<typeof createMockHighlight>;
  let highlightData: ReturnType<ReturnType<typeof createMockHighlight>['serialize']>['data'];
  let cardProps: Partial<CardProps> & { highlight: Highlight };
  let createNodeMock: () => HTMLElement;
  let createPortalMock: jest.Mock<React.ReactPortal, [elt: React.ReactNode]>;

  beforeAll(() => {
    createPortalMock = jest.fn((elt) => elt as React.ReactPortal);
    ReactDOM.createPortal = createPortalMock;
  });

  beforeEach(() => {
    store = createTestStore();
    highlight = createMockHighlight('asdf');
    highlightData = highlight.serialize().data;
    dispatch = jest.spyOn(store, 'dispatch');
    highlight.elements = [assertDocument().createElement('span')];
    cardProps = {
      blur: jest.fn(),
      highlight: highlight as unknown as Highlight,
      highlightOffsets: { top: 0, bottom: 0 },
      onHeightChange: () => null,
    };
    createNodeMock = () => assertDocument().createElement('div');
  });

  afterEach(() => {
    createPortalMock.mockClear();
    jest.restoreAllMocks();
  });

  it('matches snapshot when focused without note', () => {
    highlight.range.getBoundingClientRect.mockReturnValue({
      bottom: 200,
      top: 100,
    });
    const container = {
      nodeName: 'div',
      nodeType: 1,
      offsetParent: {
        nodeName: 'div',
        nodeType: 1,
        offsetTop: 50,
        tagName: 'DIV',
        title: '',
      },
      tagName: 'DIV',
      title: '',
    } as unknown as HTMLElement;
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...page, references: []}));
    store.dispatch(receiveHighlights({
      highlights: [
        {
          color: highlightStyles[0].label,
          id: highlightData.id,
        },
      ] as HighlightData[],
      pageId: '123',
    }));
    store.dispatch(focusHighlight(highlight.id));
    const component = renderer.create(<TestContainer store={store}>
      <Card {...cardProps} container={container} />
    </TestContainer>, {createNodeMock});

    const tree = component.toJSON();
    expect(tree).toMatchSnapshot();
  });

  it('matches snapshot when passed data without note', () => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...page, references: []}));
    store.dispatch(receiveHighlights({
      highlights: [
        {
          id: highlightData.id,
        },
      ] as HighlightData[],
      pageId: '123',
    }));
    store.dispatch(focusHighlight(highlight.id));
    store.dispatch(requestSearch('asdf'));
    const component = renderer.create(<TestContainer store={store}>
      <Card {...cardProps} />
    </TestContainer>, {createNodeMock});

    const tree = component.toJSON();
    expect(tree).toMatchSnapshot();
  });

  it('matches snapshot without data and preferEnd', () => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...page, references: []}));
    store.dispatch(focusHighlight(highlight.id));
    store.dispatch(openToc()); // added for css coverage
    store.dispatch(requestSearch('asd')); // added for css coverage
    cardProps.highlightOffsets = undefined; // added for css coverage
    const container = assertDocument().createElement('div');
    highlight.range.getBoundingClientRect.mockReturnValue({
      bottom: 200,
      top: 100,
    });
    jest.spyOn(cardUtils, 'getPreferEnd').mockReturnValue(true);
    const component = renderer.create(<TestContainer store={store}>
      <Card {...cardProps} container={container} />
    </TestContainer>, {createNodeMock});

    const tree = component.toJSON();
    expect(tree).toMatchSnapshot();
  });

  it('matches snapshot without data and preferEnd as false', () => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...page, references: []}));
    store.dispatch(focusHighlight(highlight.id));
    store.dispatch(openToc()); // added for css coverage
    store.dispatch(requestSearch('asd')); // added for css coverage
    cardProps.highlightOffsets = undefined; // added for css coverage
    const container = assertDocument().createElement('div');
    highlight.range.getBoundingClientRect.mockReturnValue({
      bottom: 200,
      top: 100,
    });
    jest.spyOn(cardUtils, 'getPreferEnd').mockReturnValue(false);
    const component = renderer.create(<TestContainer store={store}>
      <Card {...cardProps} container={container} />
    </TestContainer>, {createNodeMock});

    const tree = component.toJSON();
    expect(tree).toMatchSnapshot();
  });

  it('unknown style doesn\'t throw', () => {
    store.dispatch(receiveHighlights({
      highlights: [
        {
          color: 'asdfasdfadsf' as HighlightColorEnum,
          id: highlightData.id,
        },
      ] as HighlightData[],
      pageId: '123',
    }));
    expect(() => renderer.create(<TestContainer store={store}>
      <Card {...cardProps} />
    </TestContainer>, {createNodeMock})).not.toThrow();
  });

  it('switches to editing mode when onEdit is triggered', () => {
    const data = {
      annotation: 'adsf',
      color: highlightStyles[0].label,
      id: highlightData.id,
    } as HighlightData;
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...page, references: []}));
    store.dispatch(receiveHighlights({highlights: [data], pageId: '123'}));
    store.dispatch(focusHighlight(highlight.id));

    const component = renderer.create(<TestContainer store={store}>
      <Card {...cardProps} />
    </TestContainer>, {createNodeMock});

    const picker = component.root.findByType(DisplayNote);
    renderer.act(() => {
      picker.props.onEdit();
    });

    const edit = component.root.findByType(EditCard);

    expect(edit).toBeTruthy();
  });

  describe('focusing the edit form', () => {
    const renderAnnotatedCard = () => {
      const data = {
        annotation: 'adsf',
        color: highlightStyles[0].label,
        id: highlightData.id,
      } as HighlightData;
      store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
      store.dispatch(receivePage({...page, references: []}));
      store.dispatch(receiveHighlights({highlights: [data], pageId: '123'}));
      store.dispatch(focusHighlight(highlight.id));

      const tree = (shouldFocusCard: boolean) => <TestContainer store={store}>
        <Card {...cardProps} shouldFocusCard={shouldFocusCard} />
      </TestContainer>;

      let component: renderer.ReactTestRenderer;
      // act so the mount effects have run, as they have by the time a user can choose Edit
      renderer.act(() => {
        component = renderer.create(tree(false), {createNodeMock});
      });
      mockEditFocusRequests.length = 0;
      return {component: component!, tree};
    };

    it('asks the edit form to take focus when Edit is chosen', () => {
      const {component} = renderAnnotatedCard();
      expect(component.root.findByType(DisplayNote).props.shouldFocusCard).toBe(false);

      renderer.act(() => {
        component.root.findByType(DisplayNote).props.onEdit();
      });

      expect(mockEditFocusRequests).toContain(true);
    });

    it('stops forcing the request once the form has had it, so later requests reach the form', () => {
      const {component, tree} = renderAnnotatedCard();

      renderer.act(() => {
        component.root.findByType(DisplayNote).props.onEdit();
      });
      expect(component.root.findByType(EditCard).props.shouldFocusCard).toBe(false);

      renderer.act(() => {
        component.update(tree(true));
      });
      expect(component.root.findByType(EditCard).props.shouldFocusCard).toBe(true);
    });

    it('does not ask the note display to take focus once editing ends', () => {
      const {component} = renderAnnotatedCard();

      renderer.act(() => {
        component.root.findByType(DisplayNote).props.onEdit();
      });
      renderer.act(() => {
        component.root.findByType(EditCard).props.onCancel();
      });

      expect(component.root.findByType(DisplayNote).props.shouldFocusCard).toBe(false);
    });
  });

  it('switches to display mode when cancelling', () => {
    const data = {
      annotation: 'adsf',
      color: highlightStyles[0].label,
      id: highlightData.id,
    } as HighlightData;
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...page, references: []}));
    store.dispatch(receiveHighlights({highlights: [data], pageId: '123'}));
    store.dispatch(focusHighlight(highlight.id));

    const component = renderer.create(<TestContainer store={store}>
      <Card {...cardProps} />
    </TestContainer>, {createNodeMock});

    const picker = component.root.findByType(DisplayNote);
    renderer.act(() => {
      picker.props.onEdit();
    });

    const edit = component.root.findByType(EditCard);
    renderer.act(() => {
      edit.props.onCancel();
    });

    expect(() => component.root.findByType(EditCard)).toThrow();
  });

  describe('which view is shown', () => {
    const style = highlightStyles[0].label;

    const renderCard = (data: Partial<HighlightData> | undefined, active: boolean) => {
      store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
      store.dispatch(receivePage({...page, references: []}));
      if (data) {
        store.dispatch(receiveHighlights({
          highlights: [{ id: highlightData.id, ...data }] as HighlightData[],
          pageId: '123',
        }));
      }
      if (active) {
        store.dispatch(focusHighlight(highlight.id));
      }
      return renderer.create(<TestContainer store={store}>
        <Card {...cardProps} />
      </TestContainer>, {createNodeMock});
    };

    const cases: Array<[string, Partial<HighlightData> | undefined, boolean, 'nothing' | 'note' | 'edit']> = [
      ['a new selection that is not focused', undefined, false, 'nothing'],
      ['a new selection that is focused', undefined, true, 'edit'],
      ['a highlight without a note that is not focused', { color: style }, false, 'nothing'],
      ['a highlight without a note that is focused', { color: style }, true, 'edit'],
      ['a highlight with a note that is not focused', { annotation: 'adsf', color: style }, false, 'note'],
      ['a highlight with a note that is focused', { annotation: 'adsf', color: style }, true, 'note'],
      [
        'a note with an unknown colour that is focused',
        { annotation: 'adsf', color: 'asdfasdfadsf' as HighlightColorEnum },
        true,
        'edit',
      ],
    ];

    cases.forEach(([name, data, active, expected]) => {
      it(`shows ${expected === 'nothing' ? 'nothing' : expected === 'note' ? 'the note' : 'the edit card'} for ${name}`, () => {
        const component = renderCard(data, active);

        expect(component.root.findAllByType(DisplayNote).length).toBe(expected === 'note' ? 1 : 0);
        expect(component.root.findAllByType(EditCard).length).toBe(expected === 'edit' ? 1 : 0);
      });
    });

    it('goes back to the note when another highlight takes focus while editing', () => {
      const component = renderCard({ annotation: 'adsf', color: style }, true);
      renderer.act(() => {
        component.root.findByType(DisplayNote).props.onEdit();
      });
      expect(component.root.findAllByType(EditCard).length).toBe(1);

      renderer.act(() => {
        store.dispatch(focusHighlight('another-highlight'));
      });

      expect(component.root.findAllByType(EditCard).length).toBe(0);
      expect(component.root.findAllByType(DisplayNote).length).toBe(1);
    });

    it('shows nothing for a highlight that was removed', () => {
      const component = renderCard({ annotation: 'adsf', color: style }, true);
      renderer.act(() => {
        component.root.findByType(DisplayNote).props.onRemove();
      });

      expect(component.root.findAllByType(DisplayNote).length).toBe(0);
      expect(component.root.findAllByType(EditCard).length).toBe(0);
    });

    it('shows nothing until the book and page have loaded', () => {
      const component = renderer.create(<TestContainer store={store}>
        <Card {...cardProps} />
      </TestContainer>, {createNodeMock});
      renderer.act(() => {
        store.dispatch(receiveHighlights({
          highlights: [{ id: highlightData.id, annotation: 'adsf', color: style }] as HighlightData[],
          pageId: '123',
        }));
      });

      expect(component.root.findAllByType(DisplayNote).length).toBe(0);
      expect(component.root.findAllByType(EditCard).length).toBe(0);
    });
  });

  describe('card height', () => {
    const style = highlightStyles[0].label;

    const renderCard = (data: Partial<HighlightData>, active: boolean, onHeightChange: jest.Mock) => {
      store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
      store.dispatch(receivePage({...page, references: []}));
      store.dispatch(receiveHighlights({
        highlights: [{ id: highlightData.id, ...data }] as HighlightData[],
        pageId: '123',
      }));
      if (active) {
        store.dispatch(focusHighlight(highlight.id));
      }
      let component!: renderer.ReactTestRenderer;
      renderer.act(() => {
        component = renderer.create(<TestContainer store={store}>
          <Card {...cardProps} onHeightChange={onHeightChange} />
        </TestContainer>, {createNodeMock});
      });
      return component;
    };

    it('is cleared for a highlight without a note that is not focused', () => {
      const onHeightChange = jest.fn();
      renderCard({ color: style }, false, onHeightChange);

      expect(onHeightChange).toHaveBeenCalledWith({ current: null });
    });

    it('is not cleared for a focused highlight', () => {
      const onHeightChange = jest.fn();
      renderCard({ color: style }, true, onHeightChange);

      expect(onHeightChange).not.toHaveBeenCalledWith({ current: null });
    });

    it('is not cleared for a highlight with a note', () => {
      const onHeightChange = jest.fn();
      renderCard({ annotation: 'adsf', color: style }, false, onHeightChange);

      expect(onHeightChange).not.toHaveBeenCalledWith({ current: null });
    });

    it('is cleared when the note of a highlight that is not focused is removed', () => {
      const onHeightChange = jest.fn();
      renderCard({ annotation: 'adsf', color: style }, false, onHeightChange);

      renderer.act(() => {
        store.dispatch(receiveHighlights({
          highlights: [{ id: highlightData.id, color: style }] as HighlightData[],
          pageId: '123',
        }));
      });

      expect(onHeightChange).toHaveBeenCalledWith({ current: null });
    });
  });

  describe('has-note class', () => {
    const style = highlightStyles[0].label;

    it('is on the highlight elements while the highlight has a note, and removed when the note is deleted', () => {
      store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
      store.dispatch(receivePage({...page, references: []}));
      store.dispatch(receiveHighlights({
        highlights: [{ id: highlightData.id, annotation: 'adsf', color: style }] as HighlightData[],
        pageId: '123',
      }));
      const element = highlight.elements[0] as unknown as HTMLElement;

      renderer.act(() => {
        renderer.create(<TestContainer store={store}>
          <Card {...cardProps} />
        </TestContainer>, {createNodeMock});
      });
      expect(element.classList.contains('has-note')).toBe(true);

      renderer.act(() => {
        store.dispatch(receiveHighlights({
          highlights: [{ id: highlightData.id, color: style }] as HighlightData[],
          pageId: '123',
        }));
      });
      expect(element.classList.contains('has-note')).toBe(false);
    });
  });

  it('removes when DisplayNote calls onRemove', () => {
    const currentHighlight = {
      annotation: 'adsf',
      color: highlightStyles[0].label,
      id: highlightData.id,
    } as HighlightData;

    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...page, references: []}));
    store.dispatch(receiveHighlights({
      highlights: [currentHighlight],
      pageId: '123',
    }));

    const locationFilters = highlightLocationFilters(store.getState());
    const location = getHighlightLocationFilterForPage(locationFilters, page);
    expect(location).toBeDefined();

    jest.useFakeTimers();
    const component = renderer.create(<TestContainer store={store}>
      <ConfirmationToastProvider>
        <Card {...cardProps} />
      </ConfirmationToastProvider>
    </TestContainer>, {createNodeMock});

    const picker = component.root.findByType(DisplayNote);
    renderer.act(() => {
      picker.props.onRemove();
    });

    expect(dispatch).toHaveBeenCalledWith(requestDeleteHighlight(currentHighlight, {
      locationFilterId: location!.id,
      pageId: page.id,
    }));

    renderer.act(() => {
      jest.runAllTimers();
    });
  });

  it('noops when remove is called but there isn\'t anything to remove', () => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...page, references: []}));
    store.dispatch(focusHighlight(highlight.id));
    const component = renderer.create(<TestContainer store={store}>
      <Card {...{...cardProps, isHidden: true}} />
    </TestContainer>, {createNodeMock});

    dispatch.mockClear();

    const picker = component.root.findByProps({ 'mock-edit': true });
    picker.props.onRemove();

    expect(dispatch).not.toHaveBeenCalled();
  });

  it('creates when DisplayNote calls onCreate', () => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...page, references: []}));
    store.dispatch(receiveHighlights({
      highlights: [
        {
          annotation: '',
          color: highlightStyles[0].label,
          id: highlight.id,
        },
      ] as HighlightData[],
      pageId: '123',
    }));
    store.dispatch(focusHighlight(highlight.id));

    dispatch.mockClear();

    const locationFilters = highlightLocationFilters(store.getState());
    const location = getHighlightLocationFilterForPage(locationFilters, page);
    expect(location).toBeDefined();

    const component = renderer.create(<TestContainer store={store}>
      <Card {...cardProps} />
    </TestContainer>, {createNodeMock});

    const editcard = component.root.findByType(EditCard);
    renderer.act(() => {
      editcard.props.onCreate();
    });

    expect(dispatch).toHaveBeenCalledWith(createHighlight({
      ...highlight.serialize().getApiPayload(),
      scopeId: 'testbook1-uuid',
      sourceId: 'testbook1-testpage1-uuid',
      sourceMetadata: {
        bookVersion: '1.0',
        pipelineVersion: book.archiveVersion,
      },
      sourceType: NewHighlightSourceTypeEnum.OpenstaxPage,
    }, {
      locationFilterId: location!.id,
      pageId: page.id,
    }));
  });

  it('renders null if highlight doen\'t have range', () => {
    (highlight as any).range = undefined;

    const component = renderer.create(<TestContainer store={store}>
      <Card {...cardProps} />
    </TestContainer>, {createNodeMock});

    expect(() => component.root.findByType(EditCard)).toThrow();
  });

  it('renders null if highlight doen\'t have range and its focused', () => {
    (highlight as any).range = undefined;
    store.dispatch(receiveHighlights({
      highlights: [
        {
          color: highlightStyles[0].label,
          id: highlightData.id,
        },
      ] as HighlightData[],
      pageId: '123',
    }));
    store.dispatch(focusHighlight(highlight.id));

    const component = renderer.create(<TestContainer store={store}>
      <Card {...cardProps} />
    </TestContainer>, {createNodeMock});

    expect(() => component.root.findByType(EditCard)).toThrow();
  });

  it('renders null if locationFilter wasn\'t found', () => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...page, id: 'not-in-book', references: []}));

    const component = renderer.create(<TestContainer store={store}>
      <Card {...cardProps} />
    </TestContainer>, {createNodeMock});

    expect(() => component.root.findByType(EditCard)).toThrow();
  });

  it('focuses on click only if it is not already focused', () => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...page, references: []}));
    store.dispatch(receiveHighlights({
      highlights: [
        { id: highlightData.id, annotation: 'asd', color: highlightStyles[0].label },
      ] as HighlightData[],
      pageId: '123',
    }));

    const component = renderer.create(<TestContainer store={store}>
      <Card {...cardProps} />
    </TestContainer>, {createNodeMock});

    expect(dispatch).not.toHaveBeenCalledWith(focusHighlight(highlightData.id));

    const card = component.root.findByProps({ 'data-testid': 'card' });
    renderer.act(() => {
      card.props.onClick();
    });

    expect(dispatch).toHaveBeenCalledWith(focusHighlight(highlightData.id));

    dispatch.mockClear();

    renderer.act(() => {
      card.props.onClick();
    });

    expect(dispatch).not.toHaveBeenCalledWith(focusHighlight(highlightData.id));
  });

  it('does not focus card when activeElement is inside data-no-card-activate', () => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...page, references: []}));
    store.dispatch(receiveHighlights({
      highlights: [
        { id: highlightData.id, annotation: 'asd', color: highlightStyles[0].label },
      ] as HighlightData[],
      pageId: '123',
    }));

    const component = renderer.create(<TestContainer store={store}>
      <Card {...cardProps} />
    </TestContainer>, {createNodeMock});

    const container = assertDocument().createElement('div');
    container.setAttribute('data-no-card-activate', '');
    const button = assertDocument().createElement('button');
    container.appendChild(button);
    assertDocument().body.appendChild(container);
    button.focus();

    const card = component.root.findByProps({ 'data-testid': 'card' });
    renderer.act(() => {
      card.props.onClick();
    });

    expect(dispatch).not.toHaveBeenCalledWith(focusHighlight(highlightData.id));

    assertDocument().body.removeChild(container);
  });

  it('displays confirm dialog when there are unsaved changes and user clicks on another card', async() => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...page, references: []}));
    store.dispatch(receiveHighlights({
      highlights: [
        { id: highlightData.id, annotation: 'asd', color: highlightStyles[0].label },
      ] as HighlightData[],
      pageId: '123',
    }));

    store.dispatch(setAnnotationChangesPending(true));

    const component = renderer.create(<TestContainer store={store}>
      <Card {...cardProps} isActive={false} />
    </TestContainer>, {createNodeMock});

    const card = component.root.findByProps({ 'data-testid': 'card' });
    await renderer.act(async() => {
      card.props.onClick();
    });

    expect(showConfirmation).toHaveBeenCalled();
  });

  it('scroll highlight into view if it is active', () => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...page, references: []}));
    const firstElement = assertDocument().createElement('span');
    // Do not add secondElement to the document for full scrollIntoView coverage
    const secondElement = assertDocument().createElement('span');
    const cardElement = assertDocument().createElement('div');
    assertWindow().document.body.append(firstElement);
    assertWindow().document.body.append(cardElement);
    store.dispatch(receiveHighlights({
      highlights: [
        { id: highlight.id, annotation: 'asd' },
      ] as HighlightData[],
      pageId: '123',
    }));

    jest.spyOn(cardUtils, 'getPreferEnd').mockReturnValue(true);

    const spyScrollIntoView = jest.spyOn(domUtils, 'scrollIntoView');

    highlight.elements = [firstElement, secondElement];

    renderer.create(<TestContainer store={store}>
      <Card {...cardProps} />
    </TestContainer>, { createNodeMock: () => cardElement });

    renderer.act(() => {
      store.dispatch(focusHighlight(highlight.id));
    });

    expect(spyScrollIntoView).toHaveBeenCalledWith(firstElement, [secondElement, cardElement]);
    expect(spyScrollIntoView).toHaveBeenCalledTimes(1);
  });

  it('uses topOffset prop when provided', () => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...page, references: []}));
    store.dispatch(receiveHighlights({
      highlights: [
        {
          annotation: 'test annotation',
          color: highlightStyles[0].label,
          id: highlightData.id,
        },
      ] as HighlightData[],
      pageId: '123',
    }));
    store.dispatch(focusHighlight(highlight.id));

    const topOffset = 150;
    const component = renderer.create(<TestContainer store={store}>
      <Card {...cardProps} topOffset={topOffset} />
    </TestContainer>, {createNodeMock});

    const card = component.root.findByProps({ 'data-testid': 'card' });
    expect(card.props.style['--card-top-offset']).toBe(`${topOffset}px`);
  });

  it('calculates topOffset from highlight when not provided', () => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...page, references: []}));
    store.dispatch(receiveHighlights({
      highlights: [
        {
          annotation: 'test annotation',
          color: highlightStyles[0].label,
          id: highlightData.id,
        },
      ] as HighlightData[],
      pageId: '123',
    }));
    store.dispatch(focusHighlight(highlight.id));

    const container = {
      nodeName: 'div',
      nodeType: 1,
      offsetParent: {
        nodeName: 'div',
        nodeType: 1,
        offsetTop: 50,
        tagName: 'DIV',
        title: '',
      },
      tagName: 'DIV',
      title: '',
    } as unknown as HTMLElement;

    highlight.range.getBoundingClientRect.mockReturnValue({
      bottom: 200,
      top: 100,
    });

    const component = renderer.create(<TestContainer store={store}>
      <Card {...cardProps} container={container} />
    </TestContainer>, {createNodeMock});

    const card = component.root.findByProps({ 'data-testid': 'card' });
    // Should be calculated using getHighlightBottomOffset
    expect(card.props.style['--card-top-offset']).toBeDefined();
  });

  it('omits --card-highlight-offset when getHighlightTopOffset returns undefined', () => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...page, references: []}));
    store.dispatch(receiveHighlights({
      highlights: [
        {
          annotation: 'test annotation',
          color: highlightStyles[0].label,
          id: highlightData.id,
        },
      ] as HighlightData[],
      pageId: '123',
    }));
    store.dispatch(focusHighlight(highlight.id));

    // Mock getHighlightTopOffset to return undefined
    jest.spyOn(cardUtils, 'getHighlightTopOffset').mockReturnValue(undefined);
    // Mock getPreferEnd to return false so it uses getHighlightTopOffset path
    jest.spyOn(cardUtils, 'getPreferEnd').mockReturnValue(false);

    const component = renderer.create(<TestContainer store={store}>
      <Card {...{...cardProps, highlightOffsets: undefined}} />
    </TestContainer>, {createNodeMock});

    const card = component.root.findByProps({ 'data-testid': 'card' });
    // When getHighlightTopOffset returns undefined, --card-highlight-offset should be omitted
    // so the CSS can fall back to --card-top-offset or auto
    expect(card.props.style['--card-highlight-offset']).toBeUndefined();
  });

  it('uses 0px fallback for --card-top-offset when getHighlightBottomOffset returns undefined', () => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...page, references: []}));
    store.dispatch(receiveHighlights({
      highlights: [
        {
          annotation: 'test annotation',
          color: highlightStyles[0].label,
          id: highlightData.id,
        },
      ] as HighlightData[],
      pageId: '123',
    }));
    store.dispatch(focusHighlight(highlight.id));

    // Mock both functions to return undefined
    jest.spyOn(cardUtils, 'getHighlightTopOffset').mockReturnValue(undefined);
    jest.spyOn(cardUtils, 'getHighlightBottomOffset').mockReturnValue(undefined);

    const component = renderer.create(<TestContainer store={store}>
      <Card {...{...cardProps, highlightOffsets: undefined}} />
    </TestContainer>, {createNodeMock});

    const card = component.root.findByProps({ 'data-testid': 'card' });
    // When getHighlightBottomOffset returns undefined, the ?? 0 fallback ensures
    // the CSS custom property is set to 0px to prevent cards from jumping to the top
    expect(card.props.style['--card-top-offset']).toBe('0px');
  });

  it('sets --card-z-index CSS custom property when zIndex is provided', () => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...page, references: []}));
    store.dispatch(receiveHighlights({
      highlights: [
        {
          annotation: 'test annotation',
          color: highlightStyles[0].label,
          id: highlightData.id,
        },
      ] as HighlightData[],
      pageId: '123',
    }));
    store.dispatch(focusHighlight(highlight.id));

    const zIndex = 25;
    const component = renderer.create(<TestContainer store={store}>
      <Card {...{...cardProps, zIndex}} />
    </TestContainer>, {createNodeMock});

    const card = component.root.findByProps({ 'data-testid': 'card' });
    // When zIndex is provided, the --card-z-index CSS custom property should be set
    expect(card.props.style['--card-z-index']).toBe(zIndex);
  });

  it('calls onHeightChange with wrapper ref when inner component triggers callback', () => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...page, references: []}));
    store.dispatch(focusHighlight(highlight.id));

    const onHeightChangeMock = jest.fn();
    const wrapperNode = assertDocument().createElement('div');
    const innerNode = assertDocument().createElement('div');
    const createNodeMockForWrapperRef = (element: { props?: { className?: string; ['mock-edit']?: boolean } }) => {
      if (element.props?.className?.includes('highlight-card')) {
        return wrapperNode;
      }

      if (element.props?.['mock-edit']) {
        return innerNode;
      }

      return createNodeMock();
    };

    const component = renderer.create(<TestContainer store={store}>
      <Card {...{...cardProps, onHeightChange: onHeightChangeMock}} />
    </TestContainer>, {createNodeMock: createNodeMockForWrapperRef});

    // The inner EditCard or DisplayNote component will call onHeightChange with its own ref
    const editCard = component.root.findByProps({ 'mock-edit': true });
    const mockInnerRef = { current: innerNode };

    // Call the onHeightChange callback that was passed to the inner component
    editCard.props.onHeightChange(mockInnerRef);

    // Verify that onHeightChange was called with the outer wrapper ref, not the inner ref
    expect(onHeightChangeMock).toHaveBeenCalledTimes(1);
    const callArg = onHeightChangeMock.mock.calls[0][0];
    expect(callArg).toHaveProperty('current');
    expect(callArg).not.toBe(mockInnerRef);
    expect(callArg.current).toBe(wrapperNode);
  });

});
