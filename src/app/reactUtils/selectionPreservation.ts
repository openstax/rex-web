import type { HTMLElement, Range } from '@openstax/types/lib.dom';
import { assertWindow } from '../utils';

// Saves the current text selection for later restoration (important for Firefox)
function saveTextSelection(win: Window): Range | null {
  const selection = win.getSelection();
  return selection && selection.rangeCount > 0
    ? selection.getRangeAt(0).cloneRange()
    : null;
}

// Input types with no text caret. Listed as exclusions rather than listing the text-capable types
// because an input with a missing or unrecognised type falls back to type=text, so defaulting to
// "has a caret" is the safe direction. This matters for the edit card: ColorPicker focuses a radio
// input, and treating that as a caret field would drop the selection the caller is preserving.
const caretlessInputSelector = [
  'button', 'checkbox', 'color', 'file', 'hidden', 'image', 'radio', 'range', 'reset', 'submit',
]
  .map((type) => `input[type='${type}']`)
  .join(',');

const holdsTextCaret = (el: HTMLElement) =>
  el.tagName === 'TEXTAREA'
  || el.isContentEditable
  || (el.tagName === 'INPUT' && !el.matches(caretlessInputSelector));

// Restores a previously saved text selection
export function restoreTextSelection(win: Window, savedRange: Range | null): void {
  if (!savedRange) {
    return;
  }

  // Don't write a document selection while a field with a text caret is focused: it deactivates
  // the caret, so the field keeps its focus ring but won't accept typing until it's clicked.
  const active = win.document.activeElement as HTMLElement | null;
  if (active && holdsTextCaret(active)) {
    return;
  }

  try {
    const sel = win.getSelection();
    if (sel) {
      sel.removeAllRanges();
      sel.addRange(savedRange);
    }
  } catch (e) {
    // Ignore restoration errors
  }
}

// Schedules selection restoration after browser processes Tab event
export function scheduleSelectionRestoration(win: Window, restoreFn: () => void): void {
  if (typeof win.requestAnimationFrame === 'function') {
    win.requestAnimationFrame(restoreFn);
  } else {
    win.setTimeout(restoreFn, 0);
  }
}

// Runs a focus-moving callback while preserving the current text selection. Moving focus into a
// control can collapse an active selection in some browsers (notably Firefox); this saves the range
// and restores it afterwards, so Tab-routing can focus the card without losing a pending selection.
export function withSelectionPreserved(fn: () => void): void {
  const win = assertWindow();
  const savedRange = safeSaveTextSelection(win);
  fn();
  restoreTextSelection(win, savedRange);
}

// Safely saves the current text selection, returning null if unavailable
export function safeSaveTextSelection(win: Window): Range | null {
  try {
    return saveTextSelection(win);
  } catch (e) {
    // Selection API unavailable or restricted context
    return null;
  }
}
