import { Highlight } from '@openstax/highlighter';
import { Document, HTMLElement, HTMLDivElement, Node } from '@openstax/types/lib.dom';
import React from 'react';
import { Provider } from 'react-redux';
import renderer from 'react-test-renderer';
import createTestStore from '../../../../test/createTestStore';
import createMockHighlight from '../../../../test/mocks/highlight';
import OnEsc from '../../../components/OnEsc';
import { onEscCallbacks } from '../../../reactUtils';
import { dispatchKeyDownEvent } from '../../../../test/reactutils';
import { runHooks } from '../../../../test/utils';
import { AppState, Store } from '../../../types';
import { assertDocument, remsToPx } from '../../../utils';
import { assertWindow } from '../../../utils/browser-assertions';
import { focusHighlight, clearFocusedHighlight } from '../actions';
import { cardMarginBottom, highlightKeyCombination } from '../constants';
import Card, { CardProps } from './Card';
import * as cardUtils from './cardUtils';
import CardWrapper from './CardWrapper';

const dispatchFocusOutEvent = (
  window: Window,
  element: Document | HTMLElement,
  relatedTarget: HTMLElement
) => {
  const focusEvent = window.document.createEvent('FocusEvent');
  focusEvent.initEvent('focusout', true, true);
  Object.defineProperty(focusEvent, 'relatedTarget', { value: relatedTarget });
  element.dispatchEvent(focusEvent);
};

const dispatchHighlightToggle = (target: HTMLElement | undefined) => {
  dispatchKeyDownEvent({ code: highlightKeyCombination.code, altKey: highlightKeyCombination.altKey, target });
};

jest.mock('./Card', () => (props: any) => <span data-mock-card {...props} />);

jest.mock('./cardUtils', () => ({
  ...jest.requireActual('./cardUtils'),
  getHighlightOffset: jest.fn(() => ({ top: 100, bottom: 100 })),
}));

let usesResizeObserverPolyfill = false;
jest.mock('resize-observer-polyfill', () => ({
  __esModule: true,
  default: jest.fn().mockImplementation((callback) => {
    usesResizeObserverPolyfill = true;
    callback();
    return {
      disconnect: jest.fn(),
      observe: jest.fn(),
      unobserve: jest.fn(),
    };
  }),
}));

describe('CardWrapper', () => {
  let store: Store;
  let container: HTMLElement;

  beforeEach(() => {
    store = createTestStore();
    container = assertDocument().createElement('div');
    assertDocument().body.appendChild(container);
  });

  afterEach(() => {
    container.remove();
  });

  it('matches snapshot', () => {
    const component = renderer.create(<Provider store={store}>
      <CardWrapper container={container} highlights={[createMockHighlight('id1')]} />
    </Provider>);

    const tree = component.toJSON();
    expect(tree).toMatchSnapshot();
  });
  // These get code coverage, but don't do anything testable I don't think.
  it('handles selectionchange', () => {
    renderer.create(<Provider store={store}>
      <CardWrapper container={container} highlights={[createMockHighlight('id1')]} />
    </Provider>);

    renderer.act(() => {
      document?.dispatchEvent(new Event('selectionchange'));
    });
    renderer.act(() => {
      store.dispatch(focusHighlight('id1'));
    });
    renderer.act(() => {
      document?.dispatchEvent(new Event('selectionchange'));
    });
    const gSpy = jest.spyOn(document!, 'getSelection').mockReturnValue({
      isCollapsed: false,
    } as any);
    renderer.act(() => {
      document?.dispatchEvent(new Event('selectionchange'));
    });
    gSpy.mockReset();
  });

  it('matches snapshot when there is no highlights', () => {
    const component = renderer.create(<Provider store={store}>
      <CardWrapper container={container} highlights={[]} />
    </Provider>);

    const tree = component.toJSON();
    expect(tree).toMatchSnapshot();
  });

  it('renders cards', () => {
    const component = renderer.create(<Provider store={store}>
      <CardWrapper container={container} highlights={[createMockHighlight(), createMockHighlight()]} />
    </Provider>);

    expect(component.root.findAllByType(Card).length).toBe(2);
  });

  it('set highlight as hidden if it\'s inside a collapsed ancestor', () => {
    const element = assertDocument().createElement('p');
    const collapsedAncestor = assertDocument().createElement('details');
    collapsedAncestor.removeAttribute('open');
    collapsedAncestor.dataset.type = 'solution';
    collapsedAncestor.appendChild(element);

    const hiddenHighlight = {
      ...createMockHighlight(),
      elements: [element],
    };

    const component = renderer.create(<Provider store={store}>
      <CardWrapper container={container} highlights={[createMockHighlight(), hiddenHighlight]} />
    </Provider>);

    const [card, hiddenCard] = component.root.findAllByType(Card);
    expect((card.props as CardProps).isHidden).toBe(false);
    expect((hiddenCard.props as CardProps).isHidden).toBe(true);
  });

  it('closing a card returns focus to its highlight and hides the card', () => {
    const highlight = createMockHighlight('id1');
    highlight.elements.push(assertDocument().createElement('span'));

    const component = renderer.create(<Provider store={store}>
      <CardWrapper container={container} highlights={[highlight as unknown as Highlight]} />
    </Provider>);

    renderer.act(() => { store.dispatch(focusHighlight(highlight.id)); });
    (highlight.focus as jest.Mock).mockClear();

    renderer.act(() => { (component.root.findByType(Card).props as CardProps).onClose(); });

    expect(highlight.focus).toHaveBeenCalled();
    expect((component.root.findByType(Card).props as CardProps).isHidden).toBe(true);
  });

  it('Escape on an existing highlight with its card open closes the card to the instructions', () => {
    const document = assertDocument();
    const highlight = createMockHighlight('id1');
    const highlightElement = document.createElement('span');
    highlight.elements.push(highlightElement);
    container.appendChild(highlightElement);

    const component = renderer.create(<Provider store={store}>
      <OnEsc />
      <CardWrapper container={container} highlights={[highlight as unknown as Highlight]} />
    </Provider>);

    renderer.act(() => { store.dispatch(focusHighlight(highlight.id)); });
    renderer.act(() => { document.dispatchEvent(new CustomEvent('showCardEvent')); });
    (highlight.focus as jest.Mock).mockClear();

    renderer.act(() => { dispatchKeyDownEvent({ key: 'Escape' }); });

    const cardProps = component.root.findByType(Card).props as CardProps;
    expect(highlight.focus).toHaveBeenCalled();
    expect(cardProps.shouldFocusCard).toBe(false);
    expect(cardProps.isHidden).toBeFalsy();
    expect(store.getState().content.highlights.currentPage.focused).toBe(highlight.id);
  });

  it('Escape on a new selection hides the card but keeps the selection', () => {
    const highlight = createMockHighlight('id1');
    const removeAllRanges = jest.fn();
    const getSelectionSpy = jest.spyOn(assertWindow(), 'getSelection').mockReturnValue(
      { removeAllRanges } as unknown as ReturnType<ReturnType<typeof assertWindow>['getSelection']>
    );

    const component = renderer.create(<Provider store={store}>
      <OnEsc />
      <CardWrapper container={container} highlights={[highlight as unknown as Highlight]} />
    </Provider>);

    renderer.act(() => { store.dispatch(focusHighlight(highlight.id)); });
    renderer.act(() => { assertDocument().dispatchEvent(new CustomEvent('showCardEvent')); });
    expect((component.root.findByType(Card).props as CardProps).shouldFocusCard).toBe(true);
    (highlight.focus as jest.Mock).mockClear();

    renderer.act(() => { dispatchKeyDownEvent({ key: 'Escape' }); });

    expect(store.getState().content.highlights.currentPage.focused).toBeUndefined();
    expect((component.root.findByType(Card).props as CardProps).shouldFocusCard).toBe(false);
    expect(highlight.focus).not.toHaveBeenCalled();
    expect(removeAllRanges).not.toHaveBeenCalled();

    getSelectionSpy.mockRestore();
  });

  it('handles Escape only while a focused highlight\'s card is showing', () => {
    const document = assertDocument();
    const highlight = createMockHighlight('id1');
    const highlightElement = document.createElement('span');
    highlight.elements.push(highlightElement);
    container.appendChild(highlightElement);
    const before = onEscCallbacks.length;

    const component = renderer.create(<Provider store={store}>
      <OnEsc />
      <CardWrapper container={container} highlights={[highlight as unknown as Highlight]} />
    </Provider>);

    expect(onEscCallbacks.length).toBe(before);

    renderer.act(() => { store.dispatch(focusHighlight(highlight.id)); });
    renderer.act(() => { document.dispatchEvent(new CustomEvent('showCardEvent')); });
    expect(onEscCallbacks.length).toBe(before + 1);

    renderer.act(() => { dispatchKeyDownEvent({ key: 'Escape' }); });
    expect(onEscCallbacks.length).toBe(before + 1);

    renderer.act(() => { dispatchKeyDownEvent({ key: 'Escape' }); });
    expect((component.root.findByType(Card).props as CardProps).isHidden).toBe(true);
    expect(onEscCallbacks.length).toBe(before);

    component.unmount();
  });

  it(`handles card's height changes`, () => {
    const component = renderer.create(<Provider store={store}>
      <CardWrapper container={container} highlights={[createMockHighlight(), createMockHighlight()]} />
    </Provider>);

    const [card1, card2] = component.root.findAllByType(Card);

    // Update state with a height
    renderer.act(() => {
      card1.props.onHeightChange({ current: { offsetHeight: 100 } });
      card2.props.onHeightChange({ current: { offsetHeight: 100 } });
    });
    // Cards are now centered on their highlights. With mock returning {top: 100, bottom: 100} (0 height highlight)
    // and card height of 100px, centered position is: 100 + (0/2) - (100/2) = 50
    expect(card1.props.topOffset).toEqual(50);
    expect(card2.props.topOffset).toEqual(50 + 100 + remsToPx(cardMarginBottom));

    // Noops when height is the same
    renderer.act(() => {
      card1.props.onHeightChange({ current: { offsetHeight: 100 } });
    });
    expect(card1.props.topOffset).toEqual(50);
    expect(card2.props.topOffset).toEqual(50 + 100 + remsToPx(cardMarginBottom));

    // Handle null value
    renderer.act(() => {
      card1.props.onHeightChange({ current: null });
    });
    // First card have null height (treated as 0), so centered at 100 + (0/2) - (0/2) = 100
    // Second card starts at the highlight top offset, centered: 100 + (0/2) - (100/2) = 50
    expect(card1.props.topOffset).toEqual(100);
    expect(card2.props.topOffset).toEqual(50);

    expect(() => component.root.findAllByType(Card)).not.toThrow();
  });

  it(`update only these cards that needs it when focusing highlight`, () => {
    const highlights = [createMockHighlight(), createMockHighlight(), createMockHighlight(), createMockHighlight()];
    // Simulate existing highlights by adding mock DOM elements
    // This indicates these are saved highlights, not new text selections
    highlights.forEach(h => {
      h.elements = [document?.createElement('span') as HTMLElement];
    });
    const highlightsPositionsInDocument = [0, 100, 120, 300];

    jest.spyOn(cardUtils, 'getHighlightOffset')
      .mockImplementation((_container: any, highlight: Highlight) => {
        const top = highlightsPositionsInDocument[highlights.findIndex((search) => search.id === highlight.id)];
        return {
          bottom: top,
          top,
        };
      });

    const component = renderer.create(<Provider store={store}>
      <CardWrapper container={container} highlights={highlights} />
    </Provider>);

    const [card1, card2, card3, card4] = component.root.findAllByType(Card);
    expect(card1.props.topOffset).toEqual(undefined);
    expect(card2.props.topOffset).toEqual(undefined);
    expect(card3.props.topOffset).toEqual(undefined);
    expect(card3.props.topOffset).toEqual(undefined);

    // Update state with a height
    renderer.act(() => {
      card1.props.onHeightChange({ current: { offsetHeight: 50 } });
      card2.props.onHeightChange({ current: { offsetHeight: 50 } });
      card3.props.onHeightChange({ current: { offsetHeight: 50 } });
      card4.props.onHeightChange({ current: { offsetHeight: 50 } });
    });
    // Cards are centered on their highlights (0-height highlights with 50px cards)
    expect(card1.props.topOffset).toEqual(0); // centered at 0 + 0/2 - 50/2 = -25, but max(0, -25) = 0
    expect(card2.props.topOffset).toEqual(75); // centered at 100 - 25 = 75
    // card3 centered would be 120 - 25 = 95, but card2 ends at 75+50=125
    // so stacked: 125 + margin(20) = 145
    expect(card3.props.topOffset).toEqual(145);
    expect(card4.props.topOffset).toEqual(275); // centered at 300 - 25 = 275

    // Focusing card3 should NOT reposition it (no jumping for existing highlights)
    renderer.act(() => {
      store.dispatch(focusHighlight(card3.props.highlight.id));
    });
    // All cards stay at their original positions
    expect(card1.props.topOffset).toEqual(0);
    expect(card2.props.topOffset).toEqual(75);
    expect(card3.props.topOffset).toEqual(145);
    expect(card4.props.topOffset).toEqual(275);

    // Focusing card1 should NOT reposition cards (no jumping for existing highlights)
    renderer.act(() => {
      store.dispatch(focusHighlight(card1.props.highlight.id));
    });
    // All cards stay at their positions
    expect(card1.props.topOffset).toEqual(0);
    expect(card2.props.topOffset).toEqual(75);
    expect(card3.props.topOffset).toEqual(145);
    expect(card4.props.topOffset).toEqual(275);

    // focusing card4 doesn't affect earlier cards
    renderer.act(() => {
      store.dispatch(focusHighlight(card4.props.highlight.id));
    });
    // card4 stays at its centered position, earlier cards unchanged
    expect(card1.props.topOffset).toEqual(0);
    expect(card2.props.topOffset).toEqual(75);
    expect(card3.props.topOffset).toEqual(145);
    expect(card4.props.topOffset).toEqual(275);

    expect(() => component.root.findAllByType(Card)).not.toThrow();
  });

  it('does not throw on unmount when highlight is focused', () => {
    const highlight = createMockHighlight();
    store.dispatch(focusHighlight(highlight.id));

    const component = renderer.create(<Provider store={store}>
      <CardWrapper container={container} highlights={[highlight]} />
    </Provider>);

    expect(() => component.unmount()).not.toThrow();
  });

  it('handles useKeyCombination - focus highlight in the content', () => {
    const document = assertDocument();
    const highlight = createMockHighlight();
    const highlightElement = document.createElement('span');
    container.appendChild(highlightElement);

    const cardWrapperElement = document.createElement('div');
    const cardElement = document.createElement('div');
    cardWrapperElement.append(cardElement);

    store.dispatch(focusHighlight(highlight.id));

    renderer.create(<Provider store={store}>
      <CardWrapper container={container} highlights={[highlight]} />
    </Provider>, { createNodeMock: () => cardWrapperElement });

    renderer.act(() => undefined);

    expect(store.getState().content.highlights.currentPage.focused).toEqual(highlight.id);

    renderer.act(() => {
      dispatchHighlightToggle(cardElement);
    });

    expect(highlight.focus).toHaveBeenCalled();
  });

  it('handles useKeyCombination - focus card and then handles useFocusLost - unfocus card', () => {
    const document = assertDocument();
    const highlight = createMockHighlight();
    const highlightElement = document.createElement('span');

    container.appendChild(highlightElement);
    highlight.elements.push(highlightElement);

    const cardWrapperElement = document.createElement('div');

    store.dispatch(focusHighlight(highlight.id));

    const component = renderer.create(<Provider store={store}>
      <CardWrapper container={container} highlights={[highlight]} />
    </Provider>, { createNodeMock: () => cardWrapperElement });

    renderer.act(() => {
      const card = component.root.findByType(Card);
      expect(card.props.shouldFocusCard).toEqual(false);
    });

    renderer.act(() => {
      dispatchHighlightToggle(highlightElement);
    });

    renderer.act(() => {
      const card = component.root.findByType(Card);
      expect(card.props.shouldFocusCard).toEqual(true);
    });

    expect(highlight.focus).toHaveBeenCalled();

    const elementOutside = document.createElement('span');

    renderer.act(() => {
      dispatchFocusOutEvent(assertWindow(), cardWrapperElement, elementOutside);
    });

    renderer.act(() => {
      const card = component.root.findByType(Card);
      expect(card.props.shouldFocusCard).toEqual(false);
    });
  });

  it('handles useKeyCombination - hide/unhide cards', () => {
    const document = assertDocument();
    const highlight1 = createMockHighlight('id1');
    const highlight2 = createMockHighlight('id2');
    const highlightElement1 = document.createElement('span');
    const highlightElement2 = document.createElement('span');
    const selectionHighlight = { id: 'string', elements: [] };

    highlight1.elements.push(highlightElement1);
    highlight2.elements.push(highlightElement2);
    container.appendChild(highlightElement1);
    container.appendChild(highlightElement2);
    renderer.create(
      <Provider store={store}>
        <OnEsc />
        <CardWrapper
          container={container}
          highlights={[highlight1, highlight2, selectionHighlight]}
        />
      </Provider>
    );

    // These tests get code coverage but do not update the highlight structures
    // so that we can see that they worked as expected
    renderer.act(() => { store.dispatch(clearFocusedHighlight()); });

    // Expect cards to be hidden
    renderer.act(() => {
      // Simulate pressing Escape to hide card
      dispatchKeyDownEvent({
        key: 'Escape',
        target: document.body,
      });
    });

    renderer.act(() => {
      store.dispatch(focusHighlight(highlight1.id));
    });

    renderer.act(() => {
      // Simulate pressing Escape to hide card
      dispatchKeyDownEvent({
        key: 'Escape',
        target: document.body,
      });
    });

    // Expect cards to be visible again
    renderer.act(() => {
      // Simulate pressing Enter to unhide cards
      dispatchKeyDownEvent({
        key: 'Enter',
        target: highlightElement1,
      });
    });

    renderer.act(() => {
      // Simulate pressing Tab to unhide all cards
      dispatchKeyDownEvent({
        key: 'Tab',
        target: highlightElement1,
      });
    });

    renderer.act(() => {
      store.dispatch(focusHighlight('string'));
    });

    renderer.act(() => {
      // Simulate pressing Escape to hide card
      dispatchKeyDownEvent({
        key: 'Escape',
        target: document.body,
      });
    });

    // Trigger editOnEnter with no focusedHighlight
    renderer.act(() => {
      dispatchKeyDownEvent({
        key: 'Enter',
      });
    });

    renderer.act(() => {
      document?.dispatchEvent(new CustomEvent('showCardEvent', { bubbles: true }));
    });
    renderer.act(() => {
      document?.dispatchEvent(new CustomEvent('hideCardEvent', { bubbles: true }));
    });
  });

  it('hideCardEvent returns focus to an existing highlight so keyboard nav can continue', () => {
    const document = assertDocument();
    const highlight = createMockHighlight('id1');
    const highlightElement = document.createElement('span');
    highlight.elements.push(highlightElement);
    container.appendChild(highlightElement);

    renderer.create(
      <Provider store={store}>
        <OnEsc />
        <CardWrapper container={container} highlights={[highlight as unknown as Highlight]} />
      </Provider>
    );

    renderer.act(() => { store.dispatch(focusHighlight(highlight.id)); });

    // The "ensure focused" effect focuses on focus change; clear so we assert the hideCardEvent path.
    (highlight.focus as jest.Mock).mockClear();

    renderer.act(() => {
      document?.dispatchEvent(new CustomEvent('hideCardEvent', { bubbles: true }));
    });

    expect(highlight.focus).toHaveBeenCalled();
  });

  it('hideCardEvent does not focus a selection-only highlight (no elements)', () => {
    const document = assertDocument();
    const selectionHighlight = createMockHighlight('string');

    renderer.create(
      <Provider store={store}>
        <OnEsc />
        <CardWrapper container={container} highlights={[selectionHighlight as unknown as Highlight]} />
      </Provider>
    );

    renderer.act(() => { store.dispatch(focusHighlight(selectionHighlight.id)); });
    selectionHighlight.focus.mockClear();

    renderer.act(() => {
      document?.dispatchEvent(new CustomEvent('hideCardEvent', { bubbles: true }));
    });

    expect(selectionHighlight.focus).not.toHaveBeenCalled();
  });

  it('restoreHighlightFocusEvent refocuses an existing highlight', () => {
    const document = assertDocument();
    const highlight = createMockHighlight('id1');
    const highlightElement = document.createElement('span');
    highlight.elements.push(highlightElement);
    container.appendChild(highlightElement);

    renderer.create(
      <Provider store={store}>
        <CardWrapper container={container} highlights={[highlight as unknown as Highlight]} />
      </Provider>
    );

    renderer.act(() => { store.dispatch(focusHighlight(highlight.id)); });
    (highlight.focus as jest.Mock).mockClear();

    renderer.act(() => {
      document?.dispatchEvent(new CustomEvent('restoreHighlightFocusEvent'));
    });

    expect(highlight.focus).toHaveBeenCalled();
  });

  it('restoreHighlightFocusEvent does not focus a selection-only highlight', () => {
    const document = assertDocument();
    const selectionHighlight = createMockHighlight('string');

    renderer.create(
      <Provider store={store}>
        <CardWrapper container={container} highlights={[selectionHighlight as unknown as Highlight]} />
      </Provider>
    );

    renderer.act(() => { store.dispatch(focusHighlight(selectionHighlight.id)); });
    selectionHighlight.focus.mockClear();

    renderer.act(() => {
      document?.dispatchEvent(new CustomEvent('restoreHighlightFocusEvent'));
    });

    expect(selectionHighlight.focus).not.toHaveBeenCalled();
  });

  it(
    'handles useKeyCombination - noop if trigerred in element that we dont support '
    + 'or with another key combination',
    () => {
      const document = assertDocument();
      const highlight = createMockHighlight();
      const highlightElement = document.createElement('span');
      container.appendChild(highlightElement);

      const textarea = document.createElement('textarea');
      container.appendChild(textarea);

      const elementInsideContainer = document.createElement('div');
      container.appendChild(elementInsideContainer);

      const elementOutsideOfTheContainer = document.createElement('div');
      document.body.appendChild(elementOutsideOfTheContainer);

      const cardWrapperElement = document.createElement('div');

      store.dispatch(focusHighlight(highlight.id));

      const component = renderer.create(<Provider store={store}>
        <CardWrapper container={container} highlights={[highlight]} />
      </Provider>, { createNodeMock: () => cardWrapperElement });

      renderer.act(() => {
        const card = component.root.findByType(Card);
        expect(card.props.shouldFocusCard).toEqual(false);
      });

      renderer.act(() => {
        dispatchHighlightToggle(textarea);

        dispatchHighlightToggle(elementOutsideOfTheContainer);

        dispatchKeyDownEvent({ key: 'anotherkeythatwedontsupport', target: elementInsideContainer });
      });

      renderer.act(() => {
        const card = component.root.findByType(Card);
        expect(card.props.shouldFocusCard).toEqual(false);
      });

      expect(highlight.focus).not.toHaveBeenCalled();
    });

  it('handles useKeyCombination - noop if focusedHighlight is undefined', () => {
    const document = assertDocument();
    const highlight = createMockHighlight();
    const highlightElement = document.createElement('span');
    container.appendChild(highlightElement);

    const cardWrapperElement = document.createElement('div');
    const cardElement = document.createElement('div');
    cardWrapperElement.append(cardElement);

    renderer.create(<Provider store={store}>
      <CardWrapper container={container} highlights={[highlight]} />
    </Provider>, { createNodeMock: () => cardWrapperElement });

    renderer.act(() => undefined);

    expect(store.getState().content.highlights.currentPage.focused).toEqual(undefined);

    renderer.act(() => {
      dispatchHighlightToggle(cardElement);
    });

    expect(highlight.focus).not.toHaveBeenCalled();
  });

  it('handles useKeyCombination - noop if event.target is undefined', () => {
    const document = assertDocument();
    const highlight = createMockHighlight();
    const highlightElement = document.createElement('span');
    container.appendChild(highlightElement);

    const cardWrapperElement = document.createElement('div');
    const cardElement = document.createElement('div');
    cardWrapperElement.append(cardElement);

    store.dispatch(focusHighlight(highlight.id));

    renderer.create(<Provider store={store}>
      <CardWrapper container={container} highlights={[highlight]} />
    </Provider>, { createNodeMock: () => cardWrapperElement });

    renderer.act(() => undefined);

    expect(store.getState().content.highlights.currentPage.focused).toEqual(highlight.id);

    renderer.act(() => {
      dispatchHighlightToggle(undefined);
    });

    expect(highlight.focus).not.toHaveBeenCalled();
  });

  it('handles useKeyCombination - noop if element.current is undefined', () => {
    const document = assertDocument();
    const highlight = createMockHighlight();
    const highlightElement = document.createElement('span');
    container.appendChild(highlightElement);

    const cardWrapperElement = document.createElement('div');
    const cardElement = document.createElement('div');
    cardWrapperElement.append(cardElement);

    store.dispatch(focusHighlight(highlight.id));

    renderer.create(<Provider store={store}>
      <CardWrapper container={container} highlights={[highlight]} />
    </Provider>, { createNodeMock: () => undefined });

    renderer.act(() => undefined);

    expect(store.getState().content.highlights.currentPage.focused).toEqual(highlight.id);

    renderer.act(() => {
      dispatchKeyDownEvent({ key: highlightKeyCombination.key!, target: cardElement });
    });

    expect(highlight.focus).not.toHaveBeenCalled();
  });

  it('does not focus highlight on mouseup if selection is collapsed', () => {
    const highlights = [createMockHighlight('id1'), createMockHighlight('id2')];
    const dispatchSpy = jest.fn();
    renderer.act(() => {
      renderer.create(
        <Provider store={store}>
          <CardWrapper
            container={container}
            highlights={highlights}
            dispatch={dispatchSpy}
          />
        </Provider>
      );
    });
    const node = assertDocument().getRootNode();
    const compareDocumentPositionMock = jest.fn().mockReturnValue(node.DOCUMENT_POSITION_FOLLOWING);

    const selectionMock = {
      isCollapsed: true,
      anchorNode: {
        compareDocumentPosition: compareDocumentPositionMock,
      },
      focusNode: {
        compareDocumentPosition: compareDocumentPositionMock,
      },
    };
    const getSelectionSpy = jest.spyOn(window!, 'getSelection').mockReturnValue(selectionMock as any);

    renderer.act(() => {
      document?.dispatchEvent(new (window as any).MouseEvent('mouseup'));
    });

    expect(dispatchSpy).not.toHaveBeenCalled();

    getSelectionSpy.mockRestore();
  });

  it('does nothing on mouseup if there are no highlights', () => {
    const dispatchSpy = jest.fn();
    renderer.act(() => {
      renderer.create(
        <Provider store={store}>
          <CardWrapper
            container={container}
            highlights={[]}
            dispatch={dispatchSpy}
          />
        </Provider>
      );
    });
    const node = assertDocument().getRootNode();

    const selectionMock = {
      isCollapsed: false,
      anchorNode: {
        compareDocumentPosition: jest.fn().mockReturnValue(node.DOCUMENT_POSITION_FOLLOWING),
      },
    };
    const getSelectionSpy = jest.spyOn(window!, 'getSelection').mockReturnValue(selectionMock as any);

    renderer.act(() => {
      document?.dispatchEvent(new (window as any).MouseEvent('mouseup'));
    });

    expect(dispatchSpy).not.toHaveBeenCalled();

    getSelectionSpy.mockRestore();
  });

  describe('ResizeObserver polyfill', () => {
    it('loads', () => {
      renderer.create(<Provider store={store}>
        <CardWrapper container={container} highlights={[]} />
      </Provider>);

      runHooks(renderer);

      expect(usesResizeObserverPolyfill).toBe(true);
    });
  });

  describe('MaybeWrapper', () => {
    let wrapperStore: Store;
    let wrapperContainer: HTMLDivElement;

    beforeEach(() => {
      wrapperStore = createTestStore();
      wrapperContainer = assertDocument().createElement('div');
      assertDocument().body.appendChild(wrapperContainer);
    });

    afterEach(() => {
      wrapperContainer.remove();
    });

    it('renders Wrapper when there is a valid text highlight', () => {
      const highlight = {
        ...createMockHighlight(),
        content: '<span>ValidText123</span>',
      };
      const component = renderer.create(
        <Provider store={wrapperStore}>
          <CardWrapper container={wrapperContainer} highlights={[highlight]} />
        </Provider>
      );
      expect(component.toJSON()).not.toBeNull();
    });

    it('renders Wrapper when there is a highlight with an image', () => {
      const highlight = {
        ...createMockHighlight(),
        content: '<img src="img.png"/>',
      };
      const component = renderer.create(
        <Provider store={wrapperStore}>
          <CardWrapper container={wrapperContainer} highlights={[highlight]} />
        </Provider>
      );
      expect(component.toJSON()).not.toBeNull();
    });

    it('renders Wrapper when there is a highlight with MathJax', () => {
      const highlight = {
        ...createMockHighlight(),
        content: '<span class="MathJax">math</span>',
      };
      const component = renderer.create(
        <Provider store={wrapperStore}>
          <CardWrapper container={wrapperContainer} highlights={[highlight]} />
        </Provider>
      );
      expect(component.toJSON()).not.toBeNull();
    });

    it('does not render Wrapper when all highlights are empty', () => {
      const highlight = {
        ...createMockHighlight(),
        content: '',
      };
      const component = renderer.create(
        <Provider store={wrapperStore}>
          <CardWrapper container={wrapperContainer} highlights={[highlight]} />
        </Provider>
      );
      expect(component.toJSON()).toBeNull();
    });

    it('does not render Wrapper when all highlights have only whitespace', () => {
      const highlight = {
        ...createMockHighlight(),
        content: '   ',
      };
      const component = renderer.create(
        <Provider store={wrapperStore}>
          <CardWrapper container={wrapperContainer} highlights={[highlight]} />
        </Provider>
      );
      expect(component.toJSON()).toBeNull();
    });

    it('does not render Wrapper when all highlights have non-string content', () => {
      const highlight = {
        ...createMockHighlight(),
        content: undefined,
      };
      const component = renderer.create(
        <Provider store={wrapperStore}>
          <CardWrapper container={wrapperContainer} highlights={[highlight]} />
        </Provider>
      );
      expect(component.toJSON()).toBeNull();
    });

    it('renders Wrapper when at least one highlight is valid among invalid ones', () => {
      const validHighlight = {
        ...createMockHighlight(),
        content: '<span>ValidText</span>',
      };
      const invalidHighlight = {
        ...createMockHighlight(),
        content: '',
      };
      const component = renderer.create(
        <Provider store={wrapperStore}>
          <CardWrapper container={wrapperContainer} highlights={[invalidHighlight, validHighlight]} />
        </Provider>
      );
      expect(component.toJSON()).not.toBeNull();
    });

    it('renders Wrapper when highlight is valid with math characters', () => {
      const validHighlight = {
        ...createMockHighlight(),
        content: '<span>∑ π ∫</span>',
      };
      const component = renderer.create(
        <Provider store={wrapperStore}>
          <CardWrapper container={wrapperContainer} highlights={[validHighlight]} />
        </Provider>
      );
      expect(component.toJSON()).not.toBeNull();
    });
  });

  describe('handleGlobalMouseUp', () => {
    let mockedStore: Store;
    let mockedContainer: HTMLDivElement;
    let dispatchSpy: jest.Mock;

    beforeEach(() => {
      mockedStore = createTestStore();
      mockedContainer = assertDocument().createElement('div');
      assertDocument().body.appendChild(mockedContainer);
      dispatchSpy = jest.fn();
    });

    afterEach(() => {
      mockedContainer.remove();
      jest.restoreAllMocks();
    });

    it('does nothing if processedEvents has event', () => {
      renderer.create(
        <Provider store={mockedStore}>
          <CardWrapper container={mockedContainer} highlights={[createMockHighlight('id1')]} dispatch={dispatchSpy} />
        </Provider>
      );

      const event = new CustomEvent('mouseup');
      const dispatchEventSpy = jest.spyOn(mockedContainer, 'dispatchEvent');
      renderer.act(() => {
        document?.dispatchEvent(event);
      });

      expect(dispatchEventSpy).not.toHaveBeenCalled();
    });

    it('does nothing if selection is collapsed', () => {
      renderer.create(
        <Provider store={mockedStore}>
          <CardWrapper container={mockedContainer} highlights={[createMockHighlight('id1')]} dispatch={dispatchSpy} status='visible' />
        </Provider>
      );

      const selectionMock = {
        isCollapsed: true,
        anchorNode: {
          compareDocumentPosition: jest.fn().mockReturnValue(0),
        },
        focusNode: {},
      };
      const getSelectionSpy = jest.spyOn(window!, 'getSelection').mockReturnValue(selectionMock as any);

      renderer.act(() => {
        document?.dispatchEvent(new (window as any).MouseEvent('mouseup'));
      });

      expect(dispatchSpy).not.toHaveBeenCalled();
      getSelectionSpy.mockRestore();
    });

    it('does nothing if event target is inside the wrapper', () => {
      const dispatchSpy = jest.fn();
      const divInside = assertDocument().createElement('div');
      const cardWrapperElement = assertDocument().createElement('div');
      cardWrapperElement.appendChild(divInside);

      renderer.create(
        <Provider store={mockedStore}>
          <CardWrapper container={mockedContainer} highlights={[createMockHighlight('id1')]} dispatch={dispatchSpy} status='visible' />
        </Provider>,
        { createNodeMock: () => cardWrapperElement }
      );

      // Flush effects to register the ref
      renderer.act(() => undefined);

      const event = new (assertWindow() as any).MouseEvent('mouseup', { bubbles: true });
      Object.defineProperty(event, 'target', { value: divInside });

      renderer.act(() => {
        assertDocument().dispatchEvent(event);
      });

      expect(dispatchSpy).not.toHaveBeenCalled();
    });

    it('dispatches simulated mouseup event if selection is not collapsed', () => {
      let unmount: () => void;

      renderer.act(() => {
        const rendered = renderer.create(
          <Provider store={mockedStore}>
            <CardWrapper container={mockedContainer} highlights={[createMockHighlight('id1')]} dispatch={dispatchSpy} />
          </Provider>
        );
        unmount = rendered.unmount;
      });

      const node = assertDocument().getRootNode();
      const selectionMock = {
        isCollapsed: false,
        anchorNode: {
          compareDocumentPosition: jest.fn().mockReturnValue(node.DOCUMENT_POSITION_FOLLOWING),
        },
        focusNode: {},
        toString: () => 'some text',
      };
      const getSelectionSpy = jest.spyOn(window!, 'getSelection').mockReturnValue(selectionMock as any);

      const dispatchEventSpy = jest.spyOn(mockedContainer, 'dispatchEvent');

      renderer.act(() => {
        document?.dispatchEvent(new (window as any).MouseEvent('mouseup'));
      });

      expect(dispatchEventSpy).toHaveBeenCalledWith(expect.any(CustomEvent));

      getSelectionSpy.mockRestore();

      renderer.act(() => {
        unmount();
      });
    });
  });

  describe('position preservation and offset adjustment logic', () => {
    const document = assertDocument();

    it('preserves position when highlight already has position in initialPositions', () => {
      // Create 3 existing highlights plus 1 NEW highlight (no elements)
      const highlights = [
        createMockHighlight('h1'),
        createMockHighlight('h2'),
        createMockHighlight('h3-new'), // This will be the NEW highlight
        createMockHighlight('h4'),
      ];
      // h1, h2, h4 are existing (have elements), h3 is new (no elements)
      highlights[0].elements = [document.createElement('span') as any];
      highlights[1].elements = [document.createElement('span') as any];
      highlights[2].elements = []; // NEW highlight
      highlights[3].elements = [document.createElement('span') as any];

      const highlightsPositionsInDocument = [0, 100, 200, 300];
      jest.spyOn(cardUtils, 'getHighlightOffset')
        .mockImplementation((_container: any, highlight: Highlight) => {
          const top = highlightsPositionsInDocument[highlights.findIndex((search) => search.id === highlight.id)];
          return { bottom: top, top };
        });

      const component = renderer.create(<Provider store={store}>
        <CardWrapper container={container} highlights={highlights} />
      </Provider>);

      const [card1, card2, card3, card4] = component.root.findAllByType(Card);

      // Set heights for all cards
      renderer.act(() => {
        card1.props.onHeightChange({ current: { offsetHeight: 50 } });
        card2.props.onHeightChange({ current: { offsetHeight: 50 } });
        card3.props.onHeightChange({ current: { offsetHeight: 50 } });
        card4.props.onHeightChange({ current: { offsetHeight: 50 } });
      });

      // Focus h3 (NEW highlight, no elements) - this triggers the offset adjustment flow
      // which calls updateStackedCardsPositions twice:
      // 1. First call (line 203): calculates all positions (h1, h2, h3, h4)
      // 2. Second call (line 265): processes highlightsAfterFocused (h4) with initialPositions
      // The condition at line 98 should preserve h4's position from the first call
      renderer.act(() => {
        store.dispatch(focusHighlight(highlights[2].id));
      });

      // Verify positions are defined and the code path executed successfully
      // The main goal is to ensure the initialPositions preservation logic runs without errors
      // After focusing NEW highlight h3, offset adjustment shifts cards by +25:
      expect(card1.props.topOffset).toBe(0);    // -25 (centered) + 25 (offset) = 0
      expect(card2.props.topOffset).toBe(75);   // 75 (centered), no change
      expect(card3.props.topOffset).toBe(200);  // 175 (centered) + 25 (offset) = 200
      expect(card4.props.topOffset).toBe(275);  // 275 (centered), not affected
    });

    it('covers preferEnd true branch with text selection', () => {
      // Create a NEW highlight (no elements = fresh text selection)
      const highlight = createMockHighlight('new-highlight');
      highlight.elements = []; // NEW highlight has no DOM elements yet

      jest.spyOn(cardUtils, 'getHighlightOffset')
        .mockReturnValue({ bottom: 100, top: 50 });

      // Mock window.getSelection() to return a selection with anchorNode and focusNode
      const anchorNode = document.createElement('div');
      const focusNode = document.createElement('div');
      const node = assertDocument().getRootNode();

      // Stub compareDocumentPosition to return DOCUMENT_POSITION_FOLLOWING
      // This ensures preferEnd evaluates to true (forward selection)
      anchorNode.compareDocumentPosition = jest.fn().mockReturnValue(node.DOCUMENT_POSITION_FOLLOWING);

      const selectionMock = {
        anchorNode,
        focusNode,
        anchorOffset: 0,
        focusOffset: 10,
      };
      const getSelectionSpy = jest.spyOn(window!, 'getSelection').mockReturnValue(selectionMock as any);

      const component = renderer.create(<Provider store={store}>
        <CardWrapper container={container} highlights={[highlight]} />
      </Provider>);

      const card = component.root.findByType(Card);

      // Set height and focus the new highlight
      renderer.act(() => {
        card.props.onHeightChange({ current: { offsetHeight: 80 } });
        store.dispatch(focusHighlight(highlight.id));
      });

      // With preferEnd = true, the offset calculation:
      // - Centered offset = top + (height/2) - (cardHeight/2) = 50 + 25 - 40 = 35
      // - Target (preferEnd) = bottom - 120 = 100 - 120 = -20
      // - offsetToAdjust = 35 - (-20) = 55
      // - Final position = 35 - 55 = -20
      expect(card.props.topOffset).toBe(-20);

      getSelectionSpy.mockRestore();
    });

    it('covers early break in repositioning loop when cards have sufficient space', () => {
      // Create highlights with large gaps between them
      const highlights = [
        createMockHighlight('h1'),
        createMockHighlight('h2'),
        createMockHighlight('h3'),
      ];
      // Make h3 a NEW highlight (no elements)
      highlights[0].elements = [document.createElement('span') as any];
      highlights[1].elements = [document.createElement('span') as any];
      highlights[2].elements = []; // NEW highlight

      // Position them with large gaps: 0, 200, 500
      const highlightsPositionsInDocument = [0, 200, 500];
      jest.spyOn(cardUtils, 'getHighlightOffset')
        .mockImplementation((_container: any, highlight: Highlight) => {
          const top = highlightsPositionsInDocument[highlights.findIndex((search) => search.id === highlight.id)];
          return { bottom: top, top };
        });

      const component = renderer.create(<Provider store={store}>
        <CardWrapper container={container} highlights={highlights} />
      </Provider>);

      const [card1, card2, card3] = component.root.findAllByType(Card);

      // Set heights
      renderer.act(() => {
        card1.props.onHeightChange({ current: { offsetHeight: 50 } });
        card2.props.onHeightChange({ current: { offsetHeight: 50 } });
        card3.props.onHeightChange({ current: { offsetHeight: 50 } });
      });

      // Focus the new highlight h3
      renderer.act(() => {
        store.dispatch(focusHighlight(highlights[2].id));
      });

      // Expected positions (highlights have 0 height, cards have 50px height):
      // Initial calculation:
      // - h1: centered at 0 + 0/2 - 50/2 = -25, but starts at 0 (first card, no stacking)
      // - h2: centered at 200 - 25 = 175, stacking from h1 end (50): max(175, 50) = 175
      // - h3: centered at 500 - 25 = 475, stacking from h2 end (225): max(475, 225) = 475
      // After focusing h3, offset adjustment targets h3.top = 500
      // offsetToAdjust = 475 - 500 = -25
      // Adjusted h3 = 475 - (-25) = 500
      // h2 and h1 need to check if they overlap with adjusted h3 (500)
      // h2 at 175 with height 50 ends at 225, which is < 500, so break (line 254 evaluates true)
      expect(card1.props.topOffset).toBe(0);
      expect(card2.props.topOffset).toBe(175);
      expect(card3.props.topOffset).toBe(500);
    });

  });

  describe('useTabRouting', () => {
    // When Tab has nowhere to go, focusAdjacentContent leaves the native Tab alone and defers its
    // cleanup (hiding the card) so the browser navigates from a still-mounted control.
    // These tests assert the post-cleanup state, so they run that deferred work explicitly.
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    const flushDeferredCleanup = () => renderer.act(() => {
      jest.runOnlyPendingTimers();
    });

    const setupRouting = ({ isNewSelection = false, editing = false } = {}) => {
      const document = assertDocument();
      const highlight = createMockHighlight();

      // Highlight start span in the content: the library-injected, tab-focusable anchor.
      const highlightElement = document.createElement('span');
      const srSpan = document.createElement('span');
      srSpan.setAttribute('data-for-screenreaders', 'true');
      srSpan.setAttribute('tabindex', '0');
      highlightElement.appendChild(srSpan);
      container.appendChild(highlightElement);

      // A content control that follows the highlight in document order.
      const nextLink = document.createElement('a');
      nextLink.setAttribute('href', '#next');
      container.appendChild(nextLink);

      if (!isNewSelection) {
        highlight.elements.push(highlightElement);
      }

      // Build the active card DOM that the router resolves via the wrapper ref.
      const cardWrapperElement = document.createElement('div');
      const cardNode = document.createElement('div');
      cardNode.setAttribute('data-active', 'true');
      const firstButton = document.createElement('button');
      const lastButton = document.createElement('button');
      cardNode.append(firstButton, lastButton);
      if (editing) {
        const editingMarker = document.createElement('div');
        editingMarker.setAttribute('data-editing', 'true');
        cardNode.appendChild(editingMarker);
      }
      cardWrapperElement.appendChild(cardNode);
      document.body.appendChild(cardWrapperElement);

      store.dispatch(focusHighlight(highlight.id));

      const component = renderer.create(<Provider store={store}>
        <CardWrapper container={container} highlights={[highlight]} />
      </Provider>, { createNodeMock: () => cardWrapperElement });

      renderer.act(() => undefined);

      return {
        // Unmount, not just detach the node: useTabRouting registers a document-level keydown
        // listener, so leaving the tree mounted would leave later tests running this card's
        // handler - preventing their events or clearing focus out from under them.
        cleanup: () => {
          renderer.act(() => component.unmount());
          cardWrapperElement.remove();
        },
        firstButton, highlight, highlightElement, lastButton, nextLink, srSpan,
      };
    };

    it('routes Tab from the highlight span into the card', () => {
      const { srSpan, firstButton, cleanup } = setupRouting();
      const focusSpy = jest.spyOn(firstButton, 'focus');

      renderer.act(() => {
        srSpan.focus();
        dispatchKeyDownEvent({ key: 'Tab' });
      });

      expect(focusSpy).toHaveBeenCalled();
      cleanup();
    });

    it('routes Shift+Tab from the first card control back to the highlight', () => {
      const { highlight, firstButton, cleanup } = setupRouting();

      renderer.act(() => {
        firstButton.focus();
        highlight.focus.mockClear();
        dispatchKeyDownEvent({ key: 'Tab', shiftKey: true });
      });

      expect(highlight.focus).toHaveBeenCalled();
      cleanup();
    });

    it('skips content inside a closed solution when routing Shift+Tab back through the page', () => {
      const { srSpan, highlightElement, cleanup } = setupRouting();
      // REX wraps exercise solutions in a closed <details> (wrapSolutions). Its contents stay
      // connected and keep ordinary computed styles, but focus() on them is a no-op - so routing
      // backward must stop at the summary (the real previous tab stop), not at the hidden link.
      const details = assertDocument().createElement('details');
      const summary = assertDocument().createElement('summary');
      const section = assertDocument().createElement('section');
      const solutionLink = assertDocument().createElement('a');
      solutionLink.setAttribute('href', '#solution');
      section.appendChild(solutionLink);
      details.append(summary, section);
      container.insertBefore(details, highlightElement);

      const solutionFocusSpy = jest.spyOn(solutionLink, 'focus');
      const summaryFocusSpy = jest.spyOn(summary, 'focus');

      renderer.act(() => {
        srSpan.focus();
        dispatchKeyDownEvent({ key: 'Tab', shiftKey: true });
      });

      expect(solutionFocusSpy).not.toHaveBeenCalled();
      expect(summaryFocusSpy).toHaveBeenCalled();
      details.remove();
      cleanup();
    });

    it('leaves Tab alone while focus is inside an alert dialog', () => {
      const { firstButton, cleanup } = setupRouting();
      // The delete-confirmation alertdialog owns its own focus handling; routing would pull focus
      // out of it mid-confirmation.
      const dialog = assertDocument().createElement('div');
      dialog.setAttribute('role', 'alertdialog');
      const dialogButton = assertDocument().createElement('button');
      dialog.appendChild(dialogButton);
      assertDocument().body.appendChild(dialog);
      const focusSpy = jest.spyOn(firstButton, 'focus');

      let notPrevented: boolean | undefined;
      renderer.act(() => {
        dialogButton.focus();
        notPrevented = dispatchKeyDownEvent({ key: 'Tab' });
      });

      expect(focusSpy).not.toHaveBeenCalled();
      expect(notPrevented).toBe(true);
      dialog.remove();
      cleanup();
    });

    it('skips a positive-tabindex control when leaving the card', () => {
      const { lastButton, nextLink, cleanup } = setupRouting();
      // Native sequential focus visits positive-tabindex controls before the whole tabindex=0
      // group, so one is never the next stop after a card control. REX has such an element
      // (NudgeStudyTools uses tabIndex={1}); targeting it would jump focus out of order.
      const prioritised = assertDocument().createElement('button');
      prioritised.setAttribute('tabindex', '1');
      nextLink.parentNode!.insertBefore(prioritised, nextLink);
      const prioritisedFocusSpy = jest.spyOn(prioritised, 'focus');
      const linkFocusSpy = jest.spyOn(nextLink, 'focus');

      renderer.act(() => {
        lastButton.focus();
        dispatchKeyDownEvent({ key: 'Tab' });
      });

      expect(prioritisedFocusSpy).not.toHaveBeenCalled();
      expect(linkFocusSpy).toHaveBeenCalled();
      prioritised.remove();
      cleanup();
    });

    it('does not hijack Tab from an unrelated control while a stale selection lingers', () => {
      const { firstButton, highlightElement, cleanup } = setupRouting({ isNewSelection: true });
      // Moving focus does not collapse a Selection range, so a pending selection can outlive the
      // user's attention. Tab from a toolbar control must behave normally rather than being
      // redirected into the create card.
      const outsideControl = assertDocument().createElement('button');
      assertDocument().body.appendChild(outsideControl);
      const focusSpy = jest.spyOn(firstButton, 'focus');
      const selectionMock = { isCollapsed: false, rangeCount: 0, anchorNode: highlightElement };
      const getSelectionSpy = jest.spyOn(window!, 'getSelection').mockReturnValue(selectionMock as any);

      let notPrevented: boolean | undefined;
      renderer.act(() => {
        outsideControl.focus();
        notPrevented = dispatchKeyDownEvent({ key: 'Tab' });
      });

      expect(focusSpy).not.toHaveBeenCalled();
      expect(notPrevented).toBe(true);

      getSelectionSpy.mockRestore();
      outsideControl.remove();
      cleanup();
    });

    it('treats focus inside a composite boundary control as being at the boundary', () => {
      const { highlight, firstButton, cleanup } = setupRouting();
      // A composite control can hand focus to a descendant when it receives it - the colour
      // picker fieldset focuses its selected radio - so the active element ends up inside the
      // card's first tab stop rather than being it. Comparing by identity would miss the
      // boundary and leave Shift+Tab trapped in the card.
      const inner = assertDocument().createElement('input');
      inner.setAttribute('type', 'radio');
      inner.setAttribute('tabindex', '-1');
      firstButton.appendChild(inner);

      renderer.act(() => {
        inner.focus();
        highlight.focus.mockClear();
        dispatchKeyDownEvent({ key: 'Tab', shiftKey: true });
      });

      expect(highlight.focus).toHaveBeenCalled();
      cleanup();
    });

    it('routes Tab from the last card control to the next content control and clears focus', () => {
      const { lastButton, nextLink, cleanup } = setupRouting();
      const focusSpy = jest.spyOn(nextLink, 'focus');

      renderer.act(() => {
        lastButton.focus();
        dispatchKeyDownEvent({ key: 'Tab' });
      });

      expect(focusSpy).toHaveBeenCalled();
      expect(store.getState().content.highlights.currentPage.focused).toBeUndefined();
      cleanup();
    });

    it('skips selector matches that are not real tab stops when leaving the card', () => {
      const { lastButton, nextLink, cleanup } = setupRouting();
      // `ol` matches tabbableElementsSelector (it is listed there for Firefox's scrollable ToC)
      // but focus() on it is a no-op, so routing must pass over it to the following link rather
      // than prevent Tab and strand focus on <body>.
      const orderedList = assertDocument().createElement('ol');
      nextLink.parentNode!.insertBefore(orderedList, nextLink);
      const listFocusSpy = jest.spyOn(orderedList, 'focus');
      const linkFocusSpy = jest.spyOn(nextLink, 'focus');

      renderer.act(() => {
        lastButton.focus();
        dispatchKeyDownEvent({ key: 'Tab' });
      });

      expect(listFocusSpy).not.toHaveBeenCalled();
      expect(linkFocusSpy).toHaveBeenCalled();
      orderedList.remove();
      cleanup();
    });

    it('skips content hidden by CSS when leaving the card', () => {
      const { lastButton, nextLink, cleanup } = setupRouting();
      const hiddenButton = assertDocument().createElement('button');
      hiddenButton.style.display = 'none';
      nextLink.parentNode!.insertBefore(hiddenButton, nextLink);
      const hiddenFocusSpy = jest.spyOn(hiddenButton, 'focus');
      const linkFocusSpy = jest.spyOn(nextLink, 'focus');

      renderer.act(() => {
        lastButton.focus();
        dispatchKeyDownEvent({ key: 'Tab' });
      });

      expect(hiddenFocusSpy).not.toHaveBeenCalled();
      expect(linkFocusSpy).toHaveBeenCalled();
      hiddenButton.remove();
      cleanup();
    });

    it('ignores card controls hidden by CSS when finding the card boundaries', () => {
      const { srSpan, firstButton, lastButton, cleanup } = setupRouting();
      // Responsive CSS hides some card controls (e.g. the DisplayNote dropdown on touch layouts);
      // they still match the selector, so the card's first real tab stop is the next one along.
      firstButton.style.display = 'none';
      const hiddenFocusSpy = jest.spyOn(firstButton, 'focus');
      const visibleFocusSpy = jest.spyOn(lastButton, 'focus');

      renderer.act(() => {
        srSpan.focus();
        dispatchKeyDownEvent({ key: 'Tab' });
      });

      expect(hiddenFocusSpy).not.toHaveBeenCalled();
      expect(visibleFocusSpy).toHaveBeenCalled();
      cleanup();
    });

    it('lets the native Tab happen when there is no adjacent content to move to', () => {
      const { highlight, lastButton, nextLink, cleanup } = setupRouting();
      // Nothing tabbable follows the card, so preventing Tab would leave focus on a control that
      // is about to unmount - i.e. on <body>. The browser picks the next stop instead.
      nextLink.remove();
      let notPrevented: boolean | undefined;

      renderer.act(() => {
        lastButton.focus();
        notPrevented = dispatchKeyDownEvent({ key: 'Tab' });
      });

      expect(notPrevented).toBe(true);
      // Still mounted at this point, so the browser's Tab has a node to navigate from.
      expect(store.getState().content.highlights.currentPage.focused).toBe(highlight.id);

      flushDeferredCleanup();
      expect(store.getState().content.highlights.currentPage.focused).toBeUndefined();
      cleanup();
    });

    it('does not route across card boundaries while a note is being edited', () => {
      const { lastButton, nextLink, cleanup } = setupRouting({ editing: true });
      const focusSpy = jest.spyOn(nextLink, 'focus');

      renderer.act(() => {
        lastButton.focus();
        dispatchKeyDownEvent({ key: 'Tab' });
      });

      expect(focusSpy).not.toHaveBeenCalled();
      cleanup();
    });

    it('routes Tab into the pending card for a new selection', () => {
      const { firstButton, highlightElement, cleanup } = setupRouting({ isNewSelection: true });
      const focusSpy = jest.spyOn(firstButton, 'focus');
      const selectionMock = { isCollapsed: false, rangeCount: 0, anchorNode: highlightElement };
      const getSelectionSpy = jest.spyOn(window!, 'getSelection').mockReturnValue(selectionMock as any);

      renderer.act(() => { dispatchKeyDownEvent({ key: 'Tab' }); });

      expect(focusSpy).toHaveBeenCalled();
      getSelectionSpy.mockRestore();
      cleanup();
    });

    it('routes Tab off the create button to next content and hides the card, keeping the selection', () => {
      const document = assertDocument();
      const highlight = createMockHighlight(); // new selection: elements stays []

      // Content: a selection-end text node followed by a link.
      const para = document.createElement('p');
      const selectionEndText = document.createTextNode('selected text');
      para.appendChild(selectionEndText);
      container.appendChild(para);
      const nextLink = document.createElement('a');
      nextLink.setAttribute('href', '#next');
      container.appendChild(nextLink);

      // Active pending "create" card with the create button.
      const cardWrapperElement = document.createElement('div');
      const cardNode = document.createElement('div');
      cardNode.setAttribute('data-active', 'true');
      const createButton = document.createElement('button');
      cardNode.appendChild(createButton);
      cardWrapperElement.appendChild(cardNode);
      document.body.appendChild(cardWrapperElement);

      const removeAllRanges = jest.fn();
      const getSelectionSpy = jest.spyOn(window!, 'getSelection').mockReturnValue({
        isCollapsed: false,
        rangeCount: 1,
        anchorNode: selectionEndText,
        getRangeAt: () => ({ endContainer: selectionEndText }),
        removeAllRanges,
      } as any);

      store.dispatch(focusHighlight(highlight.id));
      const component = renderer.create(<Provider store={store}>
        <CardWrapper container={container} highlights={[highlight]} />
      </Provider>, { createNodeMock: () => cardWrapperElement });
      renderer.act(() => undefined);

      const focusSpy = jest.spyOn(nextLink, 'focus');
      renderer.act(() => {
        createButton.focus();
        dispatchKeyDownEvent({ key: 'Tab' });
      });

      expect(removeAllRanges).not.toHaveBeenCalled();
      expect(focusSpy).toHaveBeenCalled();
      expect(store.getState().content.highlights.currentPage.focused).toBeUndefined();

      getSelectionSpy.mockRestore();
      renderer.act(() => component.unmount());
      cardWrapperElement.remove();
    });

    it('routes Tab off the create button past a selection whose end is in an element', () => {
      const document = assertDocument();
      const highlight = createMockHighlight(); // new selection: elements stays []

      // Selected math between two links in one paragraph, with the selection snapped to the whole
      // math element so its end is (para, 2): after the math, before the next link.
      const para = document.createElement('p');
      const prevLink = document.createElement('a');
      prevLink.setAttribute('href', '#prev');
      const math = document.createElement('span');
      const nextLink = document.createElement('a');
      nextLink.setAttribute('href', '#next');
      para.append(prevLink, math, nextLink);
      container.appendChild(para);

      const cardWrapperElement = document.createElement('div');
      const cardNode = document.createElement('div');
      cardNode.setAttribute('data-active', 'true');
      const createButton = document.createElement('button');
      cardNode.appendChild(createButton);
      cardWrapperElement.appendChild(cardNode);
      document.body.appendChild(cardWrapperElement);

      const getSelectionSpy = jest.spyOn(window!, 'getSelection').mockReturnValue({
        isCollapsed: false,
        rangeCount: 1,
        anchorNode: para,
        getRangeAt: () => ({ startContainer: para, startOffset: 1, endContainer: para, endOffset: 2 }),
        removeAllRanges: jest.fn(),
      } as any);

      store.dispatch(focusHighlight(highlight.id));
      const component = renderer.create(<Provider store={store}>
        <CardWrapper container={container} highlights={[highlight]} />
      </Provider>, { createNodeMock: () => cardWrapperElement });
      renderer.act(() => undefined);

      const nextFocusSpy = jest.spyOn(nextLink, 'focus');
      const prevFocusSpy = jest.spyOn(prevLink, 'focus');
      renderer.act(() => {
        createButton.focus();
        dispatchKeyDownEvent({ key: 'Tab' });
      });

      expect(nextFocusSpy).toHaveBeenCalled();
      expect(prevFocusSpy).not.toHaveBeenCalled();

      getSelectionSpy.mockRestore();
      renderer.act(() => component.unmount());
      cardWrapperElement.remove();
    });

    it('routes Shift+Tab off the create button to previous content and hides the card, keeping the selection', () => {
      const document = assertDocument();
      const highlight = createMockHighlight(); // new selection: elements stays []

      // Content: a previous link, then the selection-start text node.
      const prevLink = document.createElement('a');
      prevLink.setAttribute('href', '#prev');
      container.appendChild(prevLink);
      const para = document.createElement('p');
      const selectionStartText = document.createTextNode('selected text');
      para.appendChild(selectionStartText);
      container.appendChild(para);

      // Active pending "create" card with the create button.
      const cardWrapperElement = document.createElement('div');
      const cardNode = document.createElement('div');
      cardNode.setAttribute('data-active', 'true');
      const createButton = document.createElement('button');
      cardNode.appendChild(createButton);
      cardWrapperElement.appendChild(cardNode);
      document.body.appendChild(cardWrapperElement);

      const removeAllRanges = jest.fn();
      const getSelectionSpy = jest.spyOn(window!, 'getSelection').mockReturnValue({
        isCollapsed: false,
        rangeCount: 1,
        anchorNode: selectionStartText,
        getRangeAt: () => ({ startContainer: selectionStartText, endContainer: selectionStartText }),
        removeAllRanges,
      } as any);

      store.dispatch(focusHighlight(highlight.id));
      const component = renderer.create(<Provider store={store}>
        <CardWrapper container={container} highlights={[highlight]} />
      </Provider>, { createNodeMock: () => cardWrapperElement });
      renderer.act(() => undefined);

      const focusSpy = jest.spyOn(prevLink, 'focus');
      renderer.act(() => {
        createButton.focus();
        dispatchKeyDownEvent({ key: 'Tab', shiftKey: true });
      });

      expect(removeAllRanges).not.toHaveBeenCalled();
      expect(focusSpy).toHaveBeenCalled();
      expect(store.getState().content.highlights.currentPage.focused).toBeUndefined();

      getSelectionSpy.mockRestore();
      renderer.act(() => component.unmount());
      cardWrapperElement.remove();
    });

    it('routes Shift+Tab from a new selection in the content to previous content, keeping the selection', () => {
      const document = assertDocument();
      const highlight = createMockHighlight(); // new selection: elements stays []

      const prevLink = document.createElement('a');
      prevLink.setAttribute('href', '#prev');
      container.appendChild(prevLink);
      const para = document.createElement('p');
      const selectionStartText = document.createTextNode('selected text');
      para.appendChild(selectionStartText);
      container.appendChild(para);

      // The pending create card is rendered, but focus is still in the content (not on the button).
      const cardWrapperElement = document.createElement('div');
      const cardNode = document.createElement('div');
      cardNode.setAttribute('data-active', 'true');
      cardNode.appendChild(document.createElement('button'));
      cardWrapperElement.appendChild(cardNode);
      document.body.appendChild(cardWrapperElement);

      const removeAllRanges = jest.fn();
      const getSelectionSpy = jest.spyOn(window!, 'getSelection').mockReturnValue({
        isCollapsed: false,
        rangeCount: 1,
        anchorNode: selectionStartText,
        getRangeAt: () => ({ startContainer: selectionStartText, endContainer: selectionStartText }),
        removeAllRanges,
      } as any);

      store.dispatch(focusHighlight(highlight.id));
      const component = renderer.create(<Provider store={store}>
        <CardWrapper container={container} highlights={[highlight]} />
      </Provider>, { createNodeMock: () => cardWrapperElement });
      renderer.act(() => undefined);

      const focusSpy = jest.spyOn(prevLink, 'focus');
      renderer.act(() => {
        (assertDocument().activeElement as { blur?: () => void } | null)?.blur?.();
        dispatchKeyDownEvent({ key: 'Tab', shiftKey: true });
      });

      expect(removeAllRanges).not.toHaveBeenCalled();
      expect(focusSpy).toHaveBeenCalled();
      expect(store.getState().content.highlights.currentPage.focused).toBeUndefined();

      getSelectionSpy.mockRestore();
      renderer.act(() => component.unmount());
      cardWrapperElement.remove();
    });

    it('routes Shift+Tab from the highlight span to previous content, breaking the span/button loop', () => {
      const document = assertDocument();
      const highlight = createMockHighlight();

      const prevLink = document.createElement('a');
      prevLink.setAttribute('href', '#prev');
      container.appendChild(prevLink);

      const highlightElement = document.createElement('span');
      const srSpan = document.createElement('span');
      srSpan.setAttribute('data-for-screenreaders', 'true');
      srSpan.setAttribute('tabindex', '0');
      highlightElement.appendChild(srSpan);
      container.appendChild(highlightElement);
      highlight.elements.push(highlightElement);

      const cardWrapperElement = document.createElement('div');
      const cardNode = document.createElement('div');
      cardNode.setAttribute('data-active', 'true');
      cardNode.appendChild(document.createElement('button'));
      cardWrapperElement.appendChild(cardNode);
      document.body.appendChild(cardWrapperElement);

      store.dispatch(focusHighlight(highlight.id));
      const component = renderer.create(<Provider store={store}>
        <CardWrapper container={container} highlights={[highlight]} />
      </Provider>, { createNodeMock: () => cardWrapperElement });
      renderer.act(() => undefined);

      const focusSpy = jest.spyOn(prevLink, 'focus');
      renderer.act(() => {
        srSpan.focus();
        dispatchKeyDownEvent({ key: 'Tab', shiftKey: true });
      });

      expect(focusSpy).toHaveBeenCalled();
      expect(store.getState().content.highlights.currentPage.focused).toBeUndefined();

      renderer.act(() => component.unmount());
      cardWrapperElement.remove();
    });

    it('ignores non-Tab keys', () => {
      const { srSpan, firstButton, cleanup } = setupRouting();
      const focusSpy = jest.spyOn(firstButton, 'focus');

      renderer.act(() => {
        srSpan.focus();
        dispatchKeyDownEvent({ key: 'a' });
      });

      expect(focusSpy).not.toHaveBeenCalled();
      cleanup();
    });

    it('ignores Tab when there is no active element', () => {
      const { srSpan, firstButton, cleanup } = setupRouting();
      const focusSpy = jest.spyOn(firstButton, 'focus');
      const document = assertDocument();

      // Force activeElement to null so the handler bails out before resolving any card.
      Object.defineProperty(document, 'activeElement', { configurable: true, get: () => null });

      renderer.act(() => {
        srSpan.focus();
        dispatchKeyDownEvent({ key: 'Tab' });
      });

      expect(focusSpy).not.toHaveBeenCalled();

      delete (document as any).activeElement;
      cleanup();
    });

    it('routes Tab from the highlight span to next content when the card is hidden (dismissed by Escape)', () => {
      const document = assertDocument();
      const highlight = createMockHighlight();

      const highlightElement = document.createElement('span');
      const srSpan = document.createElement('span');
      srSpan.setAttribute('data-for-screenreaders', 'true');
      srSpan.setAttribute('tabindex', '0');
      highlightElement.appendChild(srSpan);
      container.appendChild(highlightElement);
      highlight.elements.push(highlightElement);

      const nextLink = document.createElement('a');
      nextLink.setAttribute('href', '#next');
      container.appendChild(nextLink);

      // The active card is marked hidden, as it would be after Escape dismisses it.
      const cardWrapperElement = document.createElement('div');
      const cardNode = document.createElement('div');
      cardNode.setAttribute('data-active', 'true');
      cardNode.setAttribute('data-hidden', 'true');
      cardNode.appendChild(document.createElement('button'));
      cardWrapperElement.appendChild(cardNode);
      document.body.appendChild(cardWrapperElement);

      store.dispatch(focusHighlight(highlight.id));
      const component = renderer.create(<Provider store={store}>
        <CardWrapper container={container} highlights={[highlight]} />
      </Provider>, { createNodeMock: () => cardWrapperElement });
      renderer.act(() => undefined);

      const focusSpy = jest.spyOn(nextLink, 'focus');
      renderer.act(() => {
        srSpan.focus();
        dispatchKeyDownEvent({ key: 'Tab' });
      });

      expect(focusSpy).toHaveBeenCalled();
      expect(store.getState().content.highlights.currentPage.focused).toBeUndefined();
      renderer.act(() => component.unmount());
      cardWrapperElement.remove();
    });

    it('handles a missing selection range when routing Tab off the create button', () => {
      const document = assertDocument();
      const highlight = createMockHighlight(); // new selection: elements stays []

      const para = document.createElement('p');
      para.appendChild(document.createTextNode('selected text'));
      container.appendChild(para);
      const nextLink = document.createElement('a');
      nextLink.setAttribute('href', '#next');
      container.appendChild(nextLink);

      const cardWrapperElement = document.createElement('div');
      const cardNode = document.createElement('div');
      cardNode.setAttribute('data-active', 'true');
      const createButton = document.createElement('button');
      cardNode.appendChild(createButton);
      cardWrapperElement.appendChild(cardNode);
      document.body.appendChild(cardWrapperElement);

      // A live selection with no range: there's no boundary node to anchor tab routing on.
      const removeAllRanges = jest.fn();
      const getSelectionSpy = jest.spyOn(window!, 'getSelection').mockReturnValue({
        isCollapsed: false,
        rangeCount: 0,
        removeAllRanges,
      } as any);

      store.dispatch(focusHighlight(highlight.id));
      const component = renderer.create(<Provider store={store}>
        <CardWrapper container={container} highlights={[highlight]} />
      </Provider>, { createNodeMock: () => cardWrapperElement });
      renderer.act(() => undefined);

      const focusSpy = jest.spyOn(nextLink, 'focus');
      renderer.act(() => {
        createButton.focus();
        dispatchKeyDownEvent({ key: 'Tab' });
      });

      // No boundary node means no adjacent content to move to, so nothing is focused.
      expect(focusSpy).not.toHaveBeenCalled();

      flushDeferredCleanup();
      expect(store.getState().content.highlights.currentPage.focused).toBeUndefined();
      expect(removeAllRanges).not.toHaveBeenCalled();

      getSelectionSpy.mockRestore();
      renderer.act(() => component.unmount());
      cardWrapperElement.remove();
    });

    it('clears focus when a hidden card has no following content to tab to', () => {
      const document = assertDocument();
      const highlight = createMockHighlight();

      // A highlight span with no tabbable content anywhere after it.
      const highlightElement = document.createElement('span');
      const srSpan = document.createElement('span');
      srSpan.setAttribute('data-for-screenreaders', 'true');
      srSpan.setAttribute('tabindex', '0');
      highlightElement.appendChild(srSpan);
      container.appendChild(highlightElement);
      highlight.elements.push(highlightElement);

      const cardWrapperElement = document.createElement('div');
      const cardNode = document.createElement('div');
      cardNode.setAttribute('data-active', 'true');
      cardNode.setAttribute('data-hidden', 'true');
      cardNode.appendChild(document.createElement('button'));
      cardWrapperElement.appendChild(cardNode);
      document.body.appendChild(cardWrapperElement);

      store.dispatch(focusHighlight(highlight.id));
      const component = renderer.create(<Provider store={store}>
        <CardWrapper container={container} highlights={[highlight]} />
      </Provider>, { createNodeMock: () => cardWrapperElement });
      renderer.act(() => undefined);

      renderer.act(() => {
        srSpan.focus();
        dispatchKeyDownEvent({ key: 'Tab' });
      });

      // No candidate tab stop follows, so focus is simply cleared - once the native Tab has run.
      flushDeferredCleanup();
      expect(store.getState().content.highlights.currentPage.focused).toBeUndefined();
      renderer.act(() => component.unmount());
      cardWrapperElement.remove();
    });

    it('handles a selection boundary node outside the container when tabbing off the create button', () => {
      const document = assertDocument();
      const highlight = createMockHighlight(); // new selection: elements stays []

      const nextLink = document.createElement('a');
      nextLink.setAttribute('href', '#next');
      container.appendChild(nextLink);

      const cardWrapperElement = document.createElement('div');
      const cardNode = document.createElement('div');
      cardNode.setAttribute('data-active', 'true');
      const createButton = document.createElement('button');
      cardNode.appendChild(createButton);
      cardWrapperElement.appendChild(cardNode);
      document.body.appendChild(cardWrapperElement);

      // The selection's end boundary is a node outside the content container.
      const outsideNode = document.createTextNode('outside');
      const removeAllRanges = jest.fn();
      const getSelectionSpy = jest.spyOn(window!, 'getSelection').mockReturnValue({
        isCollapsed: false,
        rangeCount: 1,
        getRangeAt: () => ({ endContainer: outsideNode, startContainer: outsideNode }),
        removeAllRanges,
      } as any);

      store.dispatch(focusHighlight(highlight.id));
      const component = renderer.create(<Provider store={store}>
        <CardWrapper container={container} highlights={[highlight]} />
      </Provider>, { createNodeMock: () => cardWrapperElement });
      renderer.act(() => undefined);

      const focusSpy = jest.spyOn(nextLink, 'focus');
      renderer.act(() => {
        createButton.focus();
        dispatchKeyDownEvent({ key: 'Tab' });
      });

      // The boundary is outside the container, so there's no anchor and nothing is focused.
      expect(focusSpy).not.toHaveBeenCalled();

      flushDeferredCleanup();
      expect(store.getState().content.highlights.currentPage.focused).toBeUndefined();
      expect(removeAllRanges).not.toHaveBeenCalled();

      getSelectionSpy.mockRestore();
      renderer.act(() => component.unmount());
      cardWrapperElement.remove();
    });

    it('routes Shift+Tab from the highlight span even when the card wrapper ref is unset', () => {
      const document = assertDocument();
      const highlight = createMockHighlight();

      const prevLink = document.createElement('a');
      prevLink.setAttribute('href', '#prev');
      container.appendChild(prevLink);

      const highlightElement = document.createElement('span');
      const srSpan = document.createElement('span');
      srSpan.setAttribute('data-for-screenreaders', 'true');
      srSpan.setAttribute('tabindex', '0');
      highlightElement.appendChild(srSpan);
      container.appendChild(highlightElement);
      highlight.elements.push(highlightElement);

      store.dispatch(focusHighlight(highlight.id));
      // createNodeMock returns undefined so element.current stays null.
      renderer.create(<Provider store={store}>
        <CardWrapper container={container} highlights={[highlight]} />
      </Provider>, { createNodeMock: () => undefined });
      renderer.act(() => undefined);

      const focusSpy = jest.spyOn(prevLink, 'focus');
      renderer.act(() => {
        srSpan.focus();
        dispatchKeyDownEvent({ key: 'Tab', shiftKey: true });
      });

      expect(focusSpy).toHaveBeenCalled();
      expect(store.getState().content.highlights.currentPage.focused).toBeUndefined();
    });

    it('does nothing when Tab lands on the highlight span but the visible card has no focusables', () => {
      const document = assertDocument();
      const highlight = createMockHighlight();

      const highlightElement = document.createElement('span');
      const srSpan = document.createElement('span');
      srSpan.setAttribute('data-for-screenreaders', 'true');
      srSpan.setAttribute('tabindex', '0');
      highlightElement.appendChild(srSpan);
      container.appendChild(highlightElement);
      highlight.elements.push(highlightElement);

      const nextLink = document.createElement('a');
      nextLink.setAttribute('href', '#next');
      container.appendChild(nextLink);

      // Active, visible card with no tabbable controls inside it.
      const cardWrapperElement = document.createElement('div');
      const cardNode = document.createElement('div');
      cardNode.setAttribute('data-active', 'true');
      cardWrapperElement.appendChild(cardNode);
      document.body.appendChild(cardWrapperElement);

      store.dispatch(focusHighlight(highlight.id));
      const component = renderer.create(<Provider store={store}>
        <CardWrapper container={container} highlights={[highlight]} />
      </Provider>, { createNodeMock: () => cardWrapperElement });
      renderer.act(() => undefined);

      const focusSpy = jest.spyOn(nextLink, 'focus');
      renderer.act(() => {
        srSpan.focus();
        dispatchKeyDownEvent({ key: 'Tab' });
      });

      // Card is visible but empty, and it isn't hidden, so neither branch moves focus.
      expect(focusSpy).not.toHaveBeenCalled();
      expect(store.getState().content.highlights.currentPage.focused).toBe(highlight.id);
      renderer.act(() => component.unmount());
      cardWrapperElement.remove();
    });

    it('does nothing when Tab is pressed on a non-boundary card control', () => {
      const { firstButton, highlight, nextLink, cleanup } = setupRouting();
      const focusSpy = jest.spyOn(nextLink, 'focus');

      renderer.act(() => {
        // firstButton is not the last control, so a forward Tab is not at a boundary.
        firstButton.focus();
        highlight.focus.mockClear();
        dispatchKeyDownEvent({ key: 'Tab' });
      });

      expect(focusSpy).not.toHaveBeenCalled();
      expect(highlight.focus).not.toHaveBeenCalled();
      cleanup();
    });

    it('does nothing when Tab is pressed for a new selection whose card has no focusables', () => {
      const document = assertDocument();
      const highlight = createMockHighlight(); // new selection: elements stays []

      const para = document.createElement('p');
      const selectionStartText = document.createTextNode('selected text');
      para.appendChild(selectionStartText);
      container.appendChild(para);

      // Active card rendered for the pending selection, but with no tabbable controls.
      const cardWrapperElement = document.createElement('div');
      const cardNode = document.createElement('div');
      cardNode.setAttribute('data-active', 'true');
      cardWrapperElement.appendChild(cardNode);
      document.body.appendChild(cardWrapperElement);

      const removeAllRanges = jest.fn();
      const getSelectionSpy = jest.spyOn(window!, 'getSelection').mockReturnValue({
        isCollapsed: false,
        rangeCount: 1,
        anchorNode: selectionStartText,
        getRangeAt: () => ({ startContainer: selectionStartText, endContainer: selectionStartText }),
        removeAllRanges,
      } as any);

      store.dispatch(focusHighlight(highlight.id));
      const component = renderer.create(<Provider store={store}>
        <CardWrapper container={container} highlights={[highlight]} />
      </Provider>, { createNodeMock: () => cardWrapperElement });
      renderer.act(() => undefined);

      renderer.act(() => {
        dispatchKeyDownEvent({ key: 'Tab' });
      });

      // Forward Tab with no card control to move into leaves the selection intact.
      expect(removeAllRanges).not.toHaveBeenCalled();
      expect(store.getState().content.highlights.currentPage.focused).toBe(highlight.id);

      getSelectionSpy.mockRestore();
      renderer.act(() => component.unmount());
      cardWrapperElement.remove();
    });
  });

  describe('useTabFromSelection', () => {
    const mockSelection = ({ isCollapsed = false, boundary, startOffset = 0, endOffset = 0 }: {
      isCollapsed?: boolean; boundary: Node; startOffset?: number; endOffset?: number;
    }) =>
      jest.spyOn(assertWindow(), 'getSelection').mockReturnValue({
        isCollapsed,
        rangeCount: 1,
        getRangeAt: () => ({ startContainer: boundary, startOffset, endContainer: boundary, endOffset }),
      } as unknown as ReturnType<ReturnType<typeof assertWindow>['getSelection']>);

    // Content: a link, the selected text, then another link. No card is showing. The card layer
    // sits before the content in the DOM, as it does in REX.
    const setupSelection = () => {
      const document = assertDocument();
      const prevLink = document.createElement('a');
      prevLink.setAttribute('href', '#prev');
      const selectedText = document.createTextNode('selected text');
      const nextLink = document.createElement('a');
      nextLink.setAttribute('href', '#next');
      container.append(prevLink, selectedText, nextLink);

      const cardWrapperElement = document.createElement('div');
      const cardButton = document.createElement('button');
      cardWrapperElement.appendChild(cardButton);
      document.body.insertBefore(cardWrapperElement, container);

      const component = renderer.create(<Provider store={store}>
        <CardWrapper container={container} highlights={[createMockHighlight()]} />
      </Provider>, { createNodeMock: () => cardWrapperElement });
      renderer.act(() => undefined);

      const cleanup = () => {
        renderer.act(() => component.unmount());
        cardWrapperElement.remove();
      };

      return { cardButton, cleanup, component, nextLink, prevLink, selectedText };
    };

    it('continues Tab from the selection when nothing is focused', () => {
      const { cleanup, nextLink, selectedText } = setupSelection();
      const getSelectionSpy = mockSelection({ boundary: selectedText });
      const focusSpy = jest.spyOn(nextLink, 'focus');

      let notPrevented: boolean | undefined;
      renderer.act(() => { notPrevented = dispatchKeyDownEvent({ key: 'Tab' }); });

      expect(focusSpy).toHaveBeenCalled();
      expect(notPrevented).toBe(false);
      getSelectionSpy.mockRestore();
      cleanup();
    });

    it('continues Shift+Tab from the selection when nothing is focused', () => {
      const { cleanup, prevLink, selectedText } = setupSelection();
      const getSelectionSpy = mockSelection({ boundary: selectedText });
      const focusSpy = jest.spyOn(prevLink, 'focus');

      renderer.act(() => { dispatchKeyDownEvent({ key: 'Tab', shiftKey: true }); });

      expect(focusSpy).toHaveBeenCalled();
      getSelectionSpy.mockRestore();
      cleanup();
    });

    // The selection boundaries are in the container element rather than a text node, as when the
    // selection is snapped to whole math: the container's children are prevLink, the selected text
    // and nextLink, and the selection covers child 1 only.
    it('continues Tab after a selection whose boundary is in an element', () => {
      const { cleanup, nextLink, prevLink } = setupSelection();
      const getSelectionSpy = mockSelection({ boundary: container, startOffset: 1, endOffset: 2 });
      const nextFocusSpy = jest.spyOn(nextLink, 'focus');
      const prevFocusSpy = jest.spyOn(prevLink, 'focus');

      renderer.act(() => { dispatchKeyDownEvent({ key: 'Tab' }); });

      expect(nextFocusSpy).toHaveBeenCalled();
      expect(prevFocusSpy).not.toHaveBeenCalled();
      getSelectionSpy.mockRestore();
      cleanup();
    });

    it('continues Shift+Tab before a selection whose boundary is in an element', () => {
      const { cleanup, nextLink, prevLink } = setupSelection();
      const getSelectionSpy = mockSelection({ boundary: container, startOffset: 1, endOffset: 2 });
      const nextFocusSpy = jest.spyOn(nextLink, 'focus');
      const prevFocusSpy = jest.spyOn(prevLink, 'focus');

      renderer.act(() => { dispatchKeyDownEvent({ key: 'Tab', shiftKey: true }); });

      expect(prevFocusSpy).toHaveBeenCalled();
      expect(nextFocusSpy).not.toHaveBeenCalled();
      getSelectionSpy.mockRestore();
      cleanup();
    });

    it('skips the card layer when continuing Shift+Tab from the selection', () => {
      const { cardButton, cleanup, prevLink, selectedText } = setupSelection();
      prevLink.remove();
      const getSelectionSpy = mockSelection({ boundary: selectedText });
      const focusSpy = jest.spyOn(cardButton, 'focus');

      renderer.act(() => { dispatchKeyDownEvent({ key: 'Tab', shiftKey: true }); });

      expect(focusSpy).not.toHaveBeenCalled();
      getSelectionSpy.mockRestore();
      cleanup();
    });

    it('leaves Tab alone when a control is focused', () => {
      const { cleanup, nextLink, prevLink, selectedText } = setupSelection();
      const getSelectionSpy = mockSelection({ boundary: selectedText });
      prevLink.focus();
      const focusSpy = jest.spyOn(nextLink, 'focus');

      renderer.act(() => { dispatchKeyDownEvent({ key: 'Tab' }); });

      expect(focusSpy).not.toHaveBeenCalled();
      getSelectionSpy.mockRestore();
      cleanup();
    });

    it('leaves Tab alone when nothing is selected', () => {
      const { cleanup, nextLink, selectedText } = setupSelection();
      const getSelectionSpy = mockSelection({ boundary: selectedText, isCollapsed: true });
      const focusSpy = jest.spyOn(nextLink, 'focus');

      renderer.act(() => { dispatchKeyDownEvent({ key: 'Tab' }); });

      expect(focusSpy).not.toHaveBeenCalled();
      getSelectionSpy.mockRestore();
      cleanup();
    });

    it('ignores other keys', () => {
      const { cleanup, nextLink, selectedText } = setupSelection();
      const getSelectionSpy = mockSelection({ boundary: selectedText });
      const focusSpy = jest.spyOn(nextLink, 'focus');

      renderer.act(() => { dispatchKeyDownEvent({ key: 'a' }); });

      expect(focusSpy).not.toHaveBeenCalled();
      getSelectionSpy.mockRestore();
      cleanup();
    });

    it('leaves the native Tab alone when nothing follows the selection', () => {
      const { cleanup, nextLink, selectedText } = setupSelection();
      nextLink.remove();
      const getSelectionSpy = mockSelection({ boundary: selectedText });

      let notPrevented: boolean | undefined;
      renderer.act(() => { notPrevented = dispatchKeyDownEvent({ key: 'Tab' }); });

      expect(notPrevented).toBe(true);
      getSelectionSpy.mockRestore();
      cleanup();
    });

    it('leaves the native Tab alone when the selection is outside the content', () => {
      const { cleanup, nextLink } = setupSelection();
      const getSelectionSpy = mockSelection({ boundary: assertDocument().createTextNode('outside') });
      const focusSpy = jest.spyOn(nextLink, 'focus');

      renderer.act(() => { dispatchKeyDownEvent({ key: 'Tab' }); });

      expect(focusSpy).not.toHaveBeenCalled();
      getSelectionSpy.mockRestore();
      cleanup();
    });

    it('does not route while a card is showing', () => {
      const { cleanup, component, nextLink, selectedText } = setupSelection();
      const getSelectionSpy = mockSelection({ boundary: selectedText });
      const highlight = component.root.findByType(Card).props.highlight as Highlight;
      renderer.act(() => { store.dispatch(focusHighlight(highlight.id)); });
      const focusSpy = jest.spyOn(nextLink, 'focus');

      renderer.act(() => { dispatchKeyDownEvent({ key: 'Tab' }); });

      expect(focusSpy).not.toHaveBeenCalled();
      getSelectionSpy.mockRestore();
      cleanup();
    });
  });

  describe('data attributes for CSS', () => {
    it('sets data-toc-open attribute when isTocOpen is true', () => {
      // Create a mock state with tocOpen = true
      const stateWithTocOpen = {
        ...store.getState(),
        content: {
          ...store.getState().content,
          tocOpen: true,
          search: { query: '' },
        },
      } as Partial<AppState>;

      // Create a new store with the modified state
      const storeWithTocOpen = createTestStore(stateWithTocOpen);

      const component = renderer.create(<Provider store={storeWithTocOpen}>
        <CardWrapper container={container} highlights={[createMockHighlight('id1')]} />
      </Provider>);

      const wrapper = component.root.findByProps({ className: 'highlight-card-wrapper' });
      expect(wrapper.props['data-toc-open']).toBe(true);
    });

    it('sets data-toc-open attribute to true when tocOpen is null in state', () => {
      // The default store state leaves tocOpen as null.
      const component = renderer.create(<Provider store={store}>
        <CardWrapper container={container} highlights={[createMockHighlight('id1')]} />
      </Provider>);

      const wrapper = component.root.findByProps({ className: 'highlight-card-wrapper' });
      // When tocOpen is null, it is treated as true (ToC open)
      expect(wrapper.props['data-toc-open']).toBe(true);
    });

    it('sets data-has-query attribute when hasQuery is true', () => {
      // Create a mock state with a search query
      const stateWithQuery = {
        ...store.getState(),
        content: {
          ...store.getState().content,
          search: { query: 'test query' },
        },
      } as Partial<AppState>;

      const storeWithQuery = createTestStore(stateWithQuery);

      const component = renderer.create(<Provider store={storeWithQuery}>
        <CardWrapper container={container} highlights={[createMockHighlight('id1')]} />
      </Provider>);

      const wrapper = component.root.findByProps({ className: 'highlight-card-wrapper' });
      expect(wrapper.props['data-has-query']).toBe(true);
    });
  });
});
