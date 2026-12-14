/**
 * Keeps Tab and Shift+Tab inside one or more regions of the page.
 */

import type {
  EventListener,
  HTMLElement,
  KeyboardEvent,
} from '@openstax/types/lib.dom';
import React from 'react';
import { assertDocument, assertWindow } from '../utils';
import { restoreTextSelection, safeSaveTextSelection, scheduleSelectionRestoration } from './selectionPreservation';
import { getTabbables, isTabbable, tabbableElementsSelector } from './tabbable';

// Ring buffer arithmetic for circular navigation
function ringAdd(arr: unknown[], a: number, b: number) {
  return (arr.length + a + b) % arr.length;
}

interface TrapRegion {
  container: HTMLElement;
  // The region's first and last tab stops.
  first: HTMLElement;
  last: HTMLElement;
}

// Only the two ends of a region matter, so check candidates from each end and stop at the first
// one that can take focus. This avoids a style lookup for every element on every Tab.
function findEnds(container: HTMLElement): { first: HTMLElement; last: HTMLElement } | null {
  const candidates = Array.from(container.querySelectorAll<HTMLElement>(tabbableElementsSelector));
  const first = candidates.find(isTabbable);

  if (!first) {
    return null;
  }

  let lastIndex = candidates.length - 1;
  while (!isTabbable(candidates[lastIndex])) {
    lastIndex--;
  }

  return { first, last: candidates[lastIndex] };
}

function findRegion(container: HTMLElement): TrapRegion | null {
  const ends = findEnds(container);

  return ends && { container, ...ends };
}

// A React Aria grid or tree is one tab stop. On Tab it moves focus to the collection's last
// tabbable element, and on Shift+Tab to the collection itself, after this handler has run. The
// browser's Tab then starts from there, not from the row that has focus now. React Aria marks its
// elements with data-rac. A plain grid has no such handler, so its focus is left where it is.
const collectionSelector = '[data-rac][role="grid"],[data-rac][role="treegrid"]';

function getTabOrigin(active: HTMLElement, shiftKey: boolean) {
  const collection = active.closest<HTMLElement>(collectionSelector);

  if (!collection) {
    return { origin: active, collection: null };
  }

  return { origin: shiftKey ? collection : findEnds(collection)?.last ?? active, collection };
}

// Whether `a` comes before `b` in document order. An element comes before its descendants.
function isBefore(a: HTMLElement, b: HTMLElement) {
  // eslint-disable-next-line no-bitwise
  return Boolean(a.compareDocumentPosition(b) & a.DOCUMENT_POSITION_FOLLOWING);
}

// The element to wrap to when Tab leaves one end of the current region, or null when the browser
// can move focus on its own. Focus need not be on a tab stop (a tabindex="-1" element can be
// focused by script), so it is placed by document position, the way the browser places it.
function getWrapTarget(
  regions: TrapRegion[],
  current: TrapRegion,
  activeElement: HTMLElement,
  shiftKey: boolean
): HTMLElement | null {
  const position = regions.indexOf(current);

  if (shiftKey && (activeElement === current.first || isBefore(activeElement, current.first))) {
    return regions[ringAdd(regions, position, -1)].last;
  }

  if (!shiftKey && (activeElement === current.last || isBefore(current.last, activeElement))) {
    return regions[ringAdd(regions, position, 1)].first;
  }

  return null;
}

// Creates a keydown handler that cycles Tab focus within the given containers.
// Based on https://hidde.blog/using-javascript-to-trap-focus-in-an-element/
// Preserves text selection on Firefox when Tab navigation occurs.
export function createTrapTab(...elements: HTMLElement[]) {
  const containers = elements
    .filter((c) => c && 'querySelectorAll' in c); // in some tests, this gets garbage

  if (containers.length === 0) {
    return () => null;
  }

  const win = assertWindow();

  return (event: KeyboardEvent) => {
    if (event.key !== 'Tab') {
      return;
    }

    const regions = containers
      .map(findRegion)
      .filter((region): region is TrapRegion => region !== null);

    if (regions.length === 0) {
      return;
    }

    const savedRange = safeSaveTextSelection(win);
    const restoreSelection = () => restoreTextSelection(win, savedRange);

    const startEl = assertDocument().activeElement as HTMLElement;
    const current = regions.find((region) => region.container.contains(startEl));

    // Focus has escaped the trap
    if (!current) {
      regions[0].first.focus();
      event.preventDefault();
      restoreSelection();
      return;
    }

    const { origin, collection } = getTabOrigin(startEl, event.shiftKey);
    const wrapTarget = getWrapTarget(regions, current, origin, event.shiftKey);

    if (wrapTarget) {
      wrapTarget.focus();
      event.preventDefault();
      if (collection) {
        // Keep the collection's own Tab handler from moving focus again.
        event.stopPropagation();
      }
      restoreSelection();
      return;
    }

    // Within a region the browser moves focus. Restore the selection after it does.
    scheduleSelectionRestoration(win, restoreSelection);
  };
}

// Focuses the first tabbable element while preserving text selection.
// Used for modals/overlays that need initial focus but preserve user's text selection.
function autoFocusFirstElement(el: HTMLElement): void {
  const win = assertWindow();
  const savedRange = safeSaveTextSelection(win);
  const [first] = getTabbables(el);

  if (first) {
    const currentFocus = assertDocument().activeElement;
    const isElementFocused = currentFocus && el.contains(currentFocus);

    if (!isElementFocused) {
      first.focus();
      restoreTextSelection(win, savedRange);
    }
  }
}

interface FocusTrapOptions {
  /** Set to false to leave the trap detached, e.g. so focus can be routed out of a card that is not being edited. Defaults to true. */
  isEnabled?: boolean;
  /** Focus the first tabbable element on mount. For modals and overlays. */
  autoFocus?: boolean;
  /**
   * Re-run the trap's setup when this changes: when the element behind `ref` is replaced (see
   * MediaModal), or to auto-focus again. The tab stops are found on every Tab, so a change to
   * them needs no refresh.
   */
  refreshOn?: unknown;
  /** Listen on the whole document, so Tab from outside the region moves focus into it. Defaults to the region. */
  listenOnDocument?: boolean;
}

/** The one Tab trap for a region. Only tabbable elements (see `isTabbable`) are tab stops. */
export function useFocusTrap(
  ref: React.MutableRefObject<HTMLElement | null>,
  { isEnabled = true, autoFocus, refreshOn, listenOnDocument }: FocusTrapOptions = {}
) {
  React.useEffect(() => {
    const el = ref.current;
    if (!el?.addEventListener || !isEnabled) {
      return;
    }

    if (autoFocus) {
      try {
        autoFocusFirstElement(el);
      } catch (e) {
        // Ignore errors in SSR or when window is not available
      }
    }

    const trapTab = createTrapTab(el) as EventListener;
    const target = listenOnDocument ? assertDocument() : el;

    target.addEventListener('keydown', trapTab, true);

    return () => target.removeEventListener('keydown', trapTab, true);
  }, [ref, refreshOn, autoFocus, isEnabled, listenOnDocument]);
}
