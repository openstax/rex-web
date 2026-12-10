import Highlighter, { Highlight } from '@openstax/highlighter';
import { HTMLElement, KeyboardEvent, MouseEvent, Node, Range } from '@openstax/types/lib.dom';
import React from 'react';
import { connect, useSelector } from 'react-redux';
import flow from 'lodash/fp/flow';
import { clearFocusedHighlight } from '../actions';
import ResizeObserver from 'resize-observer-polyfill';
import { isHtmlElement, isElement } from '../../../guards';
import {
  isTabbable,
  tabbableElementsSelector,
  useFocusLost,
  useKeyCombination,
  useOnEsc,
  withSelectionPreserved,
} from '../../../reactUtils';
import { AppState, Dispatch } from '../../../types';
import { assertDefined, assertDocument, assertWindow, stripHtml } from '../../../utils';
import * as selectSearch from '../../search/selectors';
import * as contentSelect from '../../selectors';
import { highlightKeyCombination } from '../constants';
import { focused } from '../selectors';
import Card from './Card';
import { editCardVisibilityHandler, getHighlightOffset, noopKeyCombinationHandler, updateCardsPositions } from './cardUtils';
import { useFocusHighlight } from './useFocusHighlight';

export interface WrapperProps {
  hasQuery: boolean;
  isTocOpen: boolean | null;
  container: HTMLElement;
  highlighter: Highlighter;
  highlights: Highlight[];
  className?: string;
  dispatch: Dispatch;
}

function checkIfHiddenByCollapsedAncestor(highlight: Highlight) {
  const highlightElement = highlight.elements[0] as HTMLElement;
  const collapsedAncestor = highlightElement
    ? highlightElement.closest('details[data-type="solution"]:not([open])')
    : null;
  return Boolean(collapsedAncestor);
}

function useCardPositionObserver(
  container: HTMLElement,
  focusedHighlight: Highlight | undefined,
  highlights: Highlight[],
  cardsHeights: Map<string, number>
) {
  const [offsets, setOffsets] = React.useState<Map<string, { top: number, bottom: number }>>(new Map());
  const [cardsPositions, setCardsPositions] = React.useState<Map<string, number>>(new Map());
  const getOffsetsForHighlight = React.useCallback((highlight: Highlight) => {
    const newOffsets = assertDefined(
      getHighlightOffset(container, highlight),
      `Couldn't get offsets for highlight with an id: ${highlight.id}`
    );

    setOffsets((state) => new Map(state).set(highlight.id, newOffsets));
    return newOffsets;
  }, [container]);
  const updatePositions = React.useCallback(() => updateCardsPositions(
    focusedHighlight,
    highlights,
    cardsHeights,
    getOffsetsForHighlight,
    checkIfHiddenByCollapsedAncestor
  ), [cardsHeights, focusedHighlight, getOffsetsForHighlight, highlights]);
  // This creates a function that doesn't require dependency updates, for use by
  // the resizeObserver effect. A little nicer than using a ref.
  const [, dispatchPositions] = React.useReducer(
    () => setCardsPositions(updatePositions()),
    undefined
  );

  React.useEffect(() => dispatchPositions(), [updatePositions]);

  React.useEffect(() => {
    const resizeObserver = new ResizeObserver(dispatchPositions);
    resizeObserver.observe(container);
    return () => resizeObserver.disconnect();
  }, [container]);

  return [cardsPositions, offsets];
}

function useCardsHeights() {
  const [cardsHeights, setCardsHeights] = React.useState<Map<string, number>>(new Map());
  const onHeightChange = React.useCallback((id: string, ref: React.RefObject<HTMLElement>) => {
    const height = ref.current ? ref.current.offsetHeight : 0;
    if (cardsHeights.get(id) !== height) {
      setCardsHeights((previous) => new Map(previous).set(id, height));
    }
  }, [cardsHeights]);

  return [cardsHeights, onHeightChange] as const;
}

// Native sequential focus visits every positive-tabindex control (in numeric order) before the
// tabindex=0/naturally-focusable group. Everything this router navigates from - the highlight's
// screen-reader span, the card controls - sits in that second group, so a positive-tabindex
// element is never its true next or previous stop. Skipping them keeps us in step with native Tab
// order; REX has one (NudgeStudyTools uses tabIndex={1}).
const isInNaturalTabOrder = (el: HTMLElement) => Number(el.getAttribute('tabindex') ?? 0) <= 0;

// A point defines a position in the document.
// It is represented by a collapsed (0-length) Range so that we can call comparePoint() on it.
// When the offset is 0, the point is at the start of the node, so everything inside the node comes after it.
function pointAt(node: Node, offset = 0): Range {
  const point = assertDocument().createRange();
  point.setStart(node, offset);
  point.collapse(true);
  return point;
}

// Finds the nearest tabbable element before/after the `reference` point in document order, excluding a
// highlight's own spans and the card wrapper. Scanning the whole document (not just the highlighter
// container) lets Tab continue to the true next/previous stop, e.g. the footer or a toolbar control.
// `exclude` takes nulls so callers can pass the card wrapper ref's current value as is.
function findAdjacentContentTabbable(
  reference: Range,
  forward: boolean,
  exclude: Array<HTMLElement | null>
): HTMLElement | null {
  const candidates = Array.from(
    assertDocument().body.querySelectorAll<HTMLElement>(tabbableElementsSelector)
  ).filter((el) =>
    // comparePoint is 1 when the element's start is after the reference point, -1 when before
    reference.comparePoint(el, 0) === (forward ? 1 : -1)
    && !exclude.some((ex) => ex && (ex === el || ex.contains(el)))
  );
  // Nearest first in the direction of travel, then the first one focus() would actually move to:
  // tabbableElementsSelector matches more than real tab stops (`ol`, CSS-hidden controls), and
  // focusing one of those is a no-op that would strand focus on <body>.
  if (!forward) {
    candidates.reverse();
  }
  return candidates.find((el) => isInNaturalTabOrder(el) && isTabbable(el)) ?? null;
}

// The point at the start/end boundary of the current selection, if inside the content container.
// Anchors tab routing for a not-yet-saved selection, which has no highlight element to anchor on.
// Keeps the boundary's offset: when the boundary is in an element (e.g. snapped to before some math)
// rather than a text node, the offset says which of the element's children are before and after it.
function selectionBoundary(container: HTMLElement, end: boolean): Range | null {
  const selection = assertWindow().getSelection();
  if (!selection || selection.rangeCount === 0) {
    return null;
  }
  const range = selection.getRangeAt(0);
  const node = end ? range.endContainer : range.startContainer;
  return container.contains(node) ? pointAt(node, end ? range.endOffset : range.startOffset) : null;
}

// The card holding the edit/create control lives in a separate DOM layer, so Tab can't reach it
// from its highlight in document order. This bridges the gap with standard Tab/Shift+Tab, moving
// focus between the highlight's [data-for-screenreaders] span, the card, and adjacent content -
// for keyboard operability (WCAG 2.1.1) without moving the card in the DOM.
function useTabRouting(
  focusedHighlight: Highlight | undefined,
  element: React.RefObject<HTMLElement>,
  container: HTMLElement,
  unfocus: () => void
) {
  const document = assertDocument();

  React.useEffect(() => {
    if (!focusedHighlight) {
      return;
    }

    const handler = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') {
        return;
      }
      const active = document.activeElement as HTMLElement | null;
      if (!active) {
        return;
      }

      // The card node for the focused highlight (EditCard dialog wrapper or DisplayNote root).
      const cardNode = element.current?.querySelector<HTMLElement>('[data-active="true"]') ?? null;
      // A card dismissed by Escape (or under a collapsed section) is visibility:hidden, so its
      // controls can't take focus. Treat it as no card: route Tab out to the adjacent content.
      const cardHidden = cardNode?.matches('[data-hidden="true"]') ?? false;
      const inCard = Boolean(cardNode?.contains(active));
      // When an expanded edit form is open (existing highlight), the EditCard tab trap owns Tab
      // within the card and cycles its controls; leave the card boundaries to it. The collapsed
      // edit/create button and the new-selection create form carry no marker, so their boundaries
      // are routed here instead.
      const isEditing = Boolean(cardNode?.querySelector('[data-editing="true"]'));
      if (active.closest('[role="alertdialog"]')) {
        return;
      }
      // tabbableElementsSelector (not focusableItemQuery) excludes tabindex="-1" controls - e.g.
      // the color-picker radios, reached via their radiogroup, not Tab. isTabbable then drops the
      // matches focus() would ignore, notably controls the responsive CSS hides (DisplayNote hides
      // its dropdown on touch layouts), so the card's real first/last tab stops are used.
      const focusables = cardNode
        ? Array.from(cardNode.querySelectorAll<HTMLElement>(tabbableElementsSelector)).filter(isTabbable)
        : [];
      const firstFocusable = focusables[0];
      const lastFocusable = focusables[focusables.length - 1];

      const elements = focusedHighlight.elements as HTMLElement[];
      const startEl = elements[0];
      const isNewSelection = elements.length === 0;

      // Move focus out of the highlight/card to the adjacent content tab stop in the given direction,
      // hiding the card. A new selection is kept, and its card stays hidden until the selection
      // changes, because the highlighter only reports a selection the first time it sees it.
      const focusAdjacentContent = (reference: Range | null, forward: boolean) => {
        const target = reference
          ? findAdjacentContentTabbable(reference, forward, [...elements, element.current])
          : null;

        if (target) {
          event.preventDefault();
          unfocus();
          withSelectionPreserved(() => target.focus());
          return;
        }

        // Nothing to move to, so the native Tab is left alone - but unfocus() unmounts the control
        // focus is currently on, and the browser resolves the default action after this handler
        // returns. Tearing the card down now would leave it navigating from a removed node and
        // falling back to <body>, so let native Tab run first and hide the card afterwards.
        // Native Tab follows DOM order from the card, which sits before the content, so going forward it
        // can land on a tab stop above the selection (and Firefox then drops the selection). Not handled,
        // because book pages always have tab stops after the content (page navigation, footer).
        assertWindow().setTimeout(unfocus, 0);
      };

      // Tab from the highlight's screen-reader span moves focus into the card.
      const onHighlightSpan = Boolean(
        startEl && startEl.contains(active) && active.hasAttribute('data-for-screenreaders')
      );
      if (onHighlightSpan && !event.shiftKey) {
        // Card is visible: move focus into it.
        if (!cardHidden && firstFocusable) {
          event.preventDefault();
          firstFocusable.focus();
          return;
        }
        // Card was dismissed (Escape): nothing to tab into, so continue to the next content control.
        if (cardHidden) {
          focusAdjacentContent(pointAt(elements[elements.length - 1]), true);
          return;
        }
      }

      // Shift+Tab from the highlight span breaks out to the previous content control. Native
      // Shift+Tab would instead land on the edit button (which sits before the content in the DOM),
      // creating a span<->button loop that can never reach earlier elements.
      if (onHighlightSpan && event.shiftKey && startEl) {
        focusAdjacentContent(pointAt(startEl), false);
        return;
      }

      if (inCard && !isEditing) {
        // Compare by containment, not identity: a composite control can move focus to a
        // descendant when it receives it (the colour picker fieldset focuses its selected radio),
        // which would leave the active element inside the boundary control rather than being it,
        // so the boundary is missed and Tab never routes out of the card.
        const atFirst = Boolean(firstFocusable?.contains(active));
        const atLast = Boolean(lastFocusable?.contains(active));
        const goingBack = event.shiftKey && atFirst;
        const goingForward = !event.shiftKey && atLast;

        // Shift+Tab off the first control of an existing highlight returns to the highlight itself.
        if (goingBack && !isNewSelection) {
          event.preventDefault();
          focusedHighlight.focus();
          return;
        }

        // At a card boundary, continue to the adjacent content control: Tab off the last control, or
        // Shift+Tab off the first control of a new selection (which has no highlight span to return
        // to). Hiding the card stops the next Tab from routing straight back into it.
        if (goingForward || goingBack) {
          const reference = isNewSelection
            ? selectionBoundary(container, goingForward)
            : pointAt(elements[elements.length - 1]);
          focusAdjacentContent(reference, goingForward);
          return;
        }
      }

      // New selection: no highlight span exists, and the card lives before the content in the DOM,
      // so native Tab/Shift+Tab would jump into the card (or, in Firefox, through <body>) instead of
      // following the content. Route both directions explicitly.
      if (isNewSelection && !inCard) {
        const selection = assertWindow().getSelection();
        const anchorInContainer = Boolean(
          selection?.anchorNode && container.contains(selection.anchorNode)
        );
        // In Chrome, focus moving away does not collapse the Selection range, so a stale pending selection
        // must not let us hijack Tab from an unrelated control - a toolbar button would get
        // redirected into the create card, or have the card hidden. Only route when focus
        // is still in the content, or nowhere in particular (the usual state right after a
        // mouse selection).
        const focusInContent = container.contains(active)
          || active === document.body
          || active === document.documentElement;
        if (selection && !selection.isCollapsed && anchorInContainer && focusInContent) {
          if (!event.shiftKey && firstFocusable) {
            // Tab: into the create card, preserving the live selection so it can still be created.
            event.preventDefault();
            withSelectionPreserved(() => firstFocusable.focus());
          } else if (event.shiftKey) {
            // Shift+Tab: back to the previous content control, hiding the card.
            focusAdjacentContent(selectionBoundary(container, false), false);
          }
        }
      }
    };

    document.addEventListener('keydown', handler, true);
    return () => document.removeEventListener('keydown', handler, true);
  }, [document, focusedHighlight, element, container, unfocus]);
}

// When focus is on nothing in particular and text is selected in the content, Tab/Shift+Tab continue
// from the selection. Firefox does this natively, but Chrome continues from wherever the last focused
// element was removed - e.g. after Escape hides the login box, the card layer before the content.
function useTabFromSelection(
  focusedHighlight: Highlight | undefined,
  element: React.RefObject<HTMLElement>,
  container: HTMLElement
) {
  const document = assertDocument();

  React.useEffect(() => {
    // While a card is showing, useTabRouting handles Tab.
    if (focusedHighlight) {
      return;
    }

    const handler = (event: KeyboardEvent) => {
      if (
        event.key !== 'Tab'
        || (document.activeElement !== document.body && document.activeElement !== document.documentElement)
        || assertWindow().getSelection()?.isCollapsed !== false
      ) {
        return;
      }

      const forward = !event.shiftKey;
      const reference = selectionBoundary(container, forward);
      const target = reference
        ? findAdjacentContentTabbable(reference, forward, [element.current])
        : null;

      if (target) {
        event.preventDefault();
        withSelectionPreserved(() => target.focus());
      }
    };

    document.addEventListener('keydown', handler, true);
    return () => document.removeEventListener('keydown', handler, true);
  }, [document, focusedHighlight, element, container]);
}

function useFocusedHighlight(
  highlights: Highlight[],
  element: React.RefObject<HTMLElement>,
  container: HTMLElement,
  unfocus: () => void
) {
  const focusedId = useSelector(focused);
  const focusedHighlight = React.useMemo(
    () => highlights.find((highlight) => highlight.id === focusedId),
    [focusedId, highlights]);
  const [shouldFocusCard, setShouldFocusCard] = React.useState(false);
  const document = assertDocument();
  const isExistingHighlight = focusedHighlight && focusedHighlight.elements.length > 0;

  // catches the "click here" event sent by the EditCard
  React.useEffect(() => {
    const handler = () => setShouldFocusCard(true);

    document.addEventListener('showCardEvent', handler);
    return () => document.removeEventListener('showCardEvent', handler);
  }, [document]);

  // Catches escape in Textarea to hide card
  React.useEffect(() => {
    const handler = () => {
      setShouldFocusCard(false);
      // The textarea is about to unmount; without moving focus first it falls to <body>, breaking
      // Tab routing. Return focus to the highlight span so keyboard nav continues from there.
      if (isExistingHighlight) {
        focusedHighlight?.focus();
      }
    };

    document.addEventListener('hideCardEvent', handler);
    return () => document.removeEventListener('hideCardEvent', handler);
  }, [document, isExistingHighlight, focusedHighlight]);

  // Cancelling the discard dialog leaves focus on <body>; put it back so Enter reopens the editor
  React.useEffect(() => {
    const handler = () => {
      if (isExistingHighlight) {
        focusedHighlight?.focus();
      }
    };

    document.addEventListener('restoreHighlightFocusEvent', handler);
    return () => document.removeEventListener('restoreHighlightFocusEvent', handler);
  }, [document, isExistingHighlight, focusedHighlight]);

  // Ensure focusedHighlight is actually focused
  React.useEffect(() => {
    if (isExistingHighlight) {
      focusedHighlight?.focus();
    }
  }, [focusedHighlight, isExistingHighlight]);

  // Pressing Enter moves the users from a highlight to the editor
  const editOnEnter = React.useCallback(() => {
    if (focusedHighlight) {
      setShouldFocusCard(true);
    }
  }, [focusedHighlight]);

  // Watch for selection change when the highlight is just a selection
  // if selection becomes empty, clear the focusedHighlight
  React.useEffect(() => {
    const handler = () => {
      if (!isExistingHighlight && document.getSelection()?.isCollapsed) {
        unfocus();
        setShouldFocusCard(false);
      }
    };

    document.addEventListener('selectionchange', handler);
    return () => document.removeEventListener('selectionchange', handler);
  }, [document, isExistingHighlight, unfocus]);

  // This function is triggered by keyboard shortcut defined in useKeyCombination(...)
  // It moves focus between Card component and highlight in the content.
  const moveFocus = React.useCallback(({ target }: KeyboardEvent) => {
    const activeElement = isHtmlElement(target) ? target : null;
    const cardIsFocused = focusedHighlight && element.current?.contains(activeElement);

    if (cardIsFocused) {
      focusedHighlight.focus();
    }
    setShouldFocusCard(!cardIsFocused);
  }, [element, focusedHighlight]);

  const keyContainer = focusedHighlight?.elements?.[0] ?? container;
  // @ts-expect-error contains is not on HTMLElement
  const notFiredFromHighlight = (el: Element) => !(focusedHighlight && keyContainer.contains(el));

  useKeyCombination({ key: 'Enter' }, editOnEnter, notFiredFromHighlight);
  useKeyCombination(highlightKeyCombination, moveFocus, noopKeyCombinationHandler([container, element]));
  // Standard-keyboard path: Tab/Shift+Tab move focus between the highlight and its card.
  useTabRouting(focusedHighlight, element, container, unfocus);
  useTabFromSelection(focusedHighlight, element, container);
  // Clear shouldFocusCard when focus is lost from the CardWrapper.
  // If we don't do this then card related for the focused highlight will be focused automatically.
  useFocusLost(element, shouldFocusCard && Boolean(isExistingHighlight), React.useCallback(() => {
    setShouldFocusCard(false);
  }, []));

  return [focusedHighlight, shouldFocusCard, setShouldFocusCard] as const;
}

function CardsForHighlights({
  highlights, container, focusedHighlight, shouldFocusCard, setShouldFocusCard, highlighter, unfocus,
}: {
  highlights: Highlight[];
  container: HTMLElement;
  focusedHighlight: Highlight | undefined;
  shouldFocusCard: boolean;
  setShouldFocusCard: (v: boolean) => void;
  highlighter: Highlighter;
  unfocus: () => void;
}) {
  const [cardsHeights, onHeightChange] = useCardsHeights();
  const [cardsPositions, offsets] = useCardPositionObserver(
    container,
    focusedHighlight,
    highlights,
    cardsHeights
  );
  const [isHiddenByEscape, dispatch] = React.useReducer(
    editCardVisibilityHandler,
    new Map(highlights.map((highlight) => [highlight.id, false]))
  );

  // For an existing highlight, the first Esc closes the card to the instructions and the second
  // hides it. For a new selection, Esc hides the card but keeps the selection; the card stays hidden
  // until the selection changes, and Tab continues from the selection (see useTabFromSelection).
  const hideCard = () => {
    const highlight = assertDefined(focusedHighlight, 'Esc hides a card only while a highlight is focused');
    if (highlight.elements.length === 0) {
      setShouldFocusCard(false);
      unfocus();
      return;
    }
    highlight.focus();
    if (shouldFocusCard) {
      setShouldFocusCard(false);
    } else {
      dispatch({ type: 'HIDE', id: highlight.id });
    }
  };
  // Same outcome as Escape on an existing highlight (the only kind that shows a close button): focus
  // returns to the highlight and the card is hidden until Enter.
  const closeCard = (highlight: Highlight) => {
    highlight.focus();
    setShouldFocusCard(false);
    dispatch({ type: 'HIDE', id: highlight.id });
  };
  const showCard = (cardId: string | undefined) => {
    dispatch({ type: 'SHOW', id: cardId });
  };
  /*
  * Allow to show EditCard using Enter key
  * It is important to preserve the default behavior of Enter key
  */
  useKeyCombination({ key: 'Enter' }, () => showCard(focusedHighlight?.id), undefined, false);

  // Esc is handled only while a focused highlight's card is showing. A handler that stays enabled
  // with nothing to do would swallow Esc for the handlers below it.
  const canHideCard = focusedHighlight !== undefined && !isHiddenByEscape.get(focusedHighlight.id);
  useOnEsc(canHideCard, hideCard);
  useFocusHighlight(showCard, highlights);
  return <>
    {highlights.map((highlight, index) => {
      const focusThisCard = shouldFocusCard && focusedHighlight === highlight;
      return <Card
        highlighter={highlighter}
        highlight={highlight}
        key={highlight.id}
        container={container}
        topOffset={cardsPositions.get(highlight.id)}
        highlightOffsets={offsets.get(highlight.id)}
        onHeightChange={(ref: React.RefObject<HTMLElement>) => onHeightChange(highlight.id, ref)}
        zIndex={highlights.length - index}
        shouldFocusCard={focusThisCard}
        onClose={() => closeCard(highlight)}
        isHidden={checkIfHiddenByCollapsedAncestor(highlight) || isHiddenByEscape.get(highlight.id)}
      />;
    })}
  </>;
}

const Wrapper = ({ highlights, hasQuery, isTocOpen, container, highlighter, dispatch }: WrapperProps) => {
  const element = React.useRef<HTMLElement>(null);
  const unfocus = flow(clearFocusedHighlight, dispatch);
  const [focusedHighlight, shouldFocusCard, setShouldFocusCard] = useFocusedHighlight(
    highlights, element, container, unfocus);

  React.useEffect(() => {
    const processedEvents = new WeakSet<MouseEvent | CustomEvent>();
    function handleGlobalMouseUp(event: MouseEvent) {
      // Avoid infinite loop calling over and over the event
      if (processedEvents.has(event)) return;
      if (isElement(event.target) && element.current?.contains(event.target)) return;
      const selection = window?.getSelection();
      if (!selection || selection.isCollapsed) return;

      // Re-dispatch the mouseup inside the highlighter container
      const simulated = new CustomEvent('mouseup', {
        bubbles: true,
        cancelable: true,
      });
      processedEvents.add(simulated);
      container.dispatchEvent(simulated);
    }
    document?.addEventListener('mouseup', handleGlobalMouseUp);
    return () => document?.removeEventListener('mouseup', handleGlobalMouseUp);
  }, [container]);

  return <div className="highlight-card-wrapper" data-has-query={hasQuery} data-toc-open={isTocOpen === null || isTocOpen} ref={element}>
    <CardsForHighlights
      highlights={highlights}
      container={container}
      focusedHighlight={focusedHighlight}
      shouldFocusCard={shouldFocusCard}
      setShouldFocusCard={setShouldFocusCard}
      highlighter={highlighter}
      unfocus={unfocus}
    />
  </div>;
};

function MaybeWrapper(props: WrapperProps) {
  const hasValidHighlight = props.highlights.some(h => {
    if (typeof h.content !== 'string') return false;
    const plainText = stripHtml(h.content, true);

    const containsImage = /<img[\s\S]*?>/i.test(h.content);
    const containsMath = /class=["']?MathJax["']?/i.test(h.content);

    return (
      plainText.length > 0 || containsImage || containsMath
    );
  });

  if (!hasValidHighlight) {
    return null;
  }
  return <Wrapper {...props} />;
}

export default connect(
  (state: AppState) => ({
    // These props control the card display modes via data attributes in CSS
    hasQuery: !!selectSearch.query(state),
    isTocOpen: contentSelect.tocOpen(state),
  })
)(MaybeWrapper);
