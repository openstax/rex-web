/**
 * Tab navigation trapping and disabling tabbing in content areas.
 */

import type {
  HTMLElement,
  KeyboardEvent,
} from '@openstax/types/lib.dom';
import React from 'react';
import { assertDocument, assertWindow } from '../utils';
import { restoreTextSelection, safeSaveTextSelection, scheduleSelectionRestoration } from './selectionPreservation';
import { focusableItemQuery, tabbableElementsSelector } from './tabbable';

// Ring buffer arithmetic for circular navigation
function ringAdd(arr: unknown[], a: number, b: number) {
  return (arr.length + a + b) % arr.length;
}

// Helper type for focusable element entries
interface FocusableEntry {
  container: HTMLElement;
  firstEl: HTMLElement;
  lastEl: HTMLElement;
  allElements: HTMLElement[];
}

// Determines the next focus element when Tab wraps around
function getNextWrapElement(
  currentIndex: number,
  isShiftKey: boolean,
  focusableElements: FocusableEntry[],
  currentEntry: FocusableEntry
): { nextElement: HTMLElement | null; shouldPreventDefault: boolean } {
  if (isShiftKey) {
    if (currentIndex <= 0) {
      // At or before first element, wrap to last
      const feIdx = focusableElements.indexOf(currentEntry);
      const newIdx = ringAdd(focusableElements, feIdx, -1);
      return {
        nextElement: focusableElements[newIdx].lastEl,
        shouldPreventDefault: true,
      };
    }
  } else {
    if (currentIndex >= currentEntry.allElements.length - 1) {
      // At or after last element, wrap to first
      const feIdx = focusableElements.indexOf(currentEntry);
      const newIdx = ringAdd(focusableElements, feIdx, 1);
      return {
        nextElement: focusableElements[newIdx].firstEl,
        shouldPreventDefault: true,
      };
    }
  }
  return { nextElement: null, shouldPreventDefault: false };
}

// Query focusable elements within containers
function queryFocusableInContainers(containers: HTMLElement[]): FocusableEntry[] {
  return containers
    .map((container) => {
      const contents = Array.from(
        container.querySelectorAll<HTMLElement>(focusableItemQuery)
      );

      return {
        container,
        firstEl: contents[0],
        lastEl: contents[contents.length - 1],
        allElements: contents,
      };
    })
    .filter((c) => c.firstEl);
}

// Creates a tab navigation trap that cycles focus within container elements
// Based on https://hidde.blog/using-javascript-to-trap-focus-in-an-element/
// IMPORTANT: Preserves text selection on Firefox when Tab navigation occurs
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

    const focusableElements = queryFocusableInContainers(containers);

    if (focusableElements.length === 0) {
      return;
    }

    const savedRange = safeSaveTextSelection(win);
    const restoreSelection = () => restoreTextSelection(win, savedRange);

    // Keep track of where we came from
    const startEl = document?.activeElement as HTMLElement;
    const feEntry = focusableElements.find((entry) =>
      entry.container.contains(startEl)
    );

    // Focus has escaped the trap
    if (!feEntry) {
      focusableElements[0].firstEl.focus();
      event.preventDefault();
      restoreSelection();
      return;
    }

    // Check if we need to wrap around (focus is at a boundary)
    const currentIndex = feEntry.allElements.indexOf(startEl);
    const { nextElement, shouldPreventDefault } = getNextWrapElement(
      currentIndex,
      event.shiftKey,
      focusableElements,
      feEntry
    );

    // If we're wrapping around, handle focus and restore selection
    if (nextElement && shouldPreventDefault) {
      nextElement.focus();
      event.preventDefault();
      restoreSelection();
      return;
    }

    // For normal Tab navigation within the same container,
    // let the browser handle it but restore selection after
    scheduleSelectionRestoration(win, restoreSelection);
  };
}

// Focuses the first focusable element while preserving text selection
// Used for modals/overlays that need initial focus but preserve user's text selection
function autoFocusFirstElement(el: HTMLElement): void {
  const win = assertWindow();
  const savedRange = safeSaveTextSelection(win);

  const focusableElements = Array.from(
    el.querySelectorAll<HTMLElement>(focusableItemQuery)
  );

  if (focusableElements.length > 0) {
    const currentFocus = assertDocument().activeElement;
    const isElementFocused = currentFocus && el.contains(currentFocus);

    if (!isElementFocused) {
      focusableElements[0].focus();
      restoreTextSelection(win, savedRange);
    }
  }
}

// Supply otherDep when focusable elements might change (see EditCard)
// Set autoFocus=true to focus the first focusable element on mount (useful for modals/overlays)
// Set isEnabled=false to leave the trap detached (e.g. so focus can be routed out of the card
// while it is not actively being edited)
export function useTrapTabNavigation(
  ref: React.MutableRefObject<HTMLElement | null>,
  otherDep?: unknown,
  autoFocus?: boolean,
  isEnabled = true
) {
  React.useEffect(() => {
    const el = ref.current;
    if (!el?.addEventListener || !isEnabled) {
      return;
    }

    // Auto-focus first element if requested (for modals/overlays)
    if (autoFocus) {
      try {
        autoFocusFirstElement(el);
      } catch (e) {
        // Ignore errors in SSR or when window is not available
      }
    }

    const trapTab = createTrapTab(el);

    el.addEventListener('keydown', trapTab, true);

    return () => el.removeEventListener('keydown', trapTab, true);
  }, [ref, otherDep, autoFocus, isEnabled]);
}

// Disables tabbing to content behind modals
export const disableContentTabbingHandler = (isEnabled: boolean) => () => {
  if (!isEnabled) {
    return;
  }
  const root = assertDocument().querySelector('#root');
  if (!root) {
    return;
  }

  root.setAttribute('aria-hidden', 'true');
  const tabbable = root.querySelectorAll(tabbableElementsSelector);

  tabbable.forEach((el) => {
    const currentTabIndex = el.getAttribute('tabindex');
    el.setAttribute('tabindex', '-1');
    if (currentTabIndex) {
      el.setAttribute('data-prev-tabindex', currentTabIndex);
    }
  });

  return () => {
    root.removeAttribute('aria-hidden');
    tabbable.forEach((el) => {
      const prevTabIndex = el.getAttribute('data-prev-tabindex');
      if (prevTabIndex) {
        el.setAttribute('tabindex', prevTabIndex);
        el.removeAttribute('data-prev-tabindex');
      } else {
        el.removeAttribute('tabindex');
      }
    });
  };
};

export const useDisableContentTabbing = (isEnabled: boolean) => {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  React.useEffect(disableContentTabbingHandler(isEnabled), [isEnabled]);
};
