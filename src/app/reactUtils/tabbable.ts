import type { HTMLElement } from '@openstax/types/lib.dom';
import { assertWindow } from '../utils';

// Elements the Tab trap cycles through: enabled form controls, links and elements with a
// non-negative tabindex. It does not check visibility. Use isTabbable for that.
export const focusableItemQuery = ([
  'button',
  'input',
  'select',
  'textarea',
  '[href]',
  'iframe:not([tabindex=\'-1\'])',
  '[tabindex]:not([tabindex=\'-1\'])',
])
  .map((s) => (s.includes('[') ? s : `${s}:not([disabled])`))
  .join(',');

// Everything that may be a tab stop, used to remove tabbability from content behind a modal.
// Based on https://stackoverflow.com/questions/1599660/which-html-elements-can-receive-focus/30753870#30753870
// and https://allyjs.io/data-tables/focusable.html
export const tabbableElementsSelector = [
  'a[href]',
  'area[href]',
  'audio',
  'button:not([disabled])',
  'details',
  'embed',
  'iframe',
  'input:not([disabled])',
  'select:not([disabled])',
  'summary',
  'textarea:not([disabled])',
  'object',
  // In Firefox elements with overflow: auto / scroll are tabbable if they are scrollable
  // and ToC is one of these elements so we add `ol` to this list.
  'ol',
  'video',
  '[contentEditable=true]',
  '[tabindex]',
]
  .map((el) => el + `:not([tabindex='-1'])`)
  .join(',');

// tabbableElementsSelector is intentionally broad: its job is to strip tabbability from
// everything behind a modal, so it matches elements that are not themselves tab stops (`ol` is
// there for Firefox's scrollable containers, `object`/`embed` never take Tab) and, being a
// selector, it also matches controls that CSS has hidden. focus() on any of those is a no-op, so
// code that picks a Tab target from that list, prevents the native Tab, and then focuses its
// pick can leave focus on nothing - i.e. on <body>. Use isTabbable to narrow such a list to
// elements focus() will actually move to.

// Elements that take Tab focus by virtue of their tag. Any element with a non-negative tabindex
// is also a tab stop, whatever its tag, so that is handled separately in isTabbable.
const nativeTabStopSelector = [
  'a[href]',
  'area[href]',
  'audio[controls]',
  'button',
  'iframe',
  'input:not([type=\'hidden\'])',
  'select',
  'summary',
  'textarea',
  'video[controls]',
  '[contentEditable=true]',
]
  .map((el) => el + ':not([disabled])')
  .join(',');

// A closed <details> shows only its summary and hides the rest, but it does so without changing
// those descendants' own computed styles (the UA hides the content slot / ::details-content), so
// a style walk cannot see it while focus() still refuses them. This is on the Tab path in REX:
// wrapSolutions() puts every exercise solution - links and all - inside a closed <details>.
const isHiddenInClosedDetails = (el: HTMLElement): boolean => {
  let child: HTMLElement = el;

  for (let node = el.parentElement; node; child = node, node = node.parentElement) {
    if (node.tagName.toLowerCase() !== 'details' || node.hasAttribute('open')) {
      continue;
    }
    // Only the first direct summary is the disclosure widget, and it stays visible/focusable;
    // everything else under a closed details is hidden, including any later summary.
    const disclosureSummary = Array.from(node.children).find(
      (candidate) => candidate.tagName.toLowerCase() === 'summary'
    );
    if (child !== disclosureSummary) {
      return true;
    }
  }

  return false;
};

// display: none (on the element or any ancestor) and visibility: hidden both make an element
// unfocusable. Deliberately style-based rather than layout-based (getClientRects/offsetParent) so
// that it gives the same answer under jsdom, which has no layout.
export const isRenderedForFocus = (el: HTMLElement): boolean => {
  const window = assertWindow();

  for (let node: HTMLElement | null = el; node; node = node.parentElement) {
    const style = window.getComputedStyle(node);
    if (style.display === 'none' || style.visibility === 'hidden') {
      return false;
    }
  }

  return el.isConnected && !isHiddenInClosedDetails(el);
};

// Things focus() always refuses, whatever the tabindex says: a disabled form control, and an
// input that has no rendered box of its own. tabbableElementsSelector reaches both through its
// generic `[tabindex]` arm, which is why the tabindex cannot be trusted on its own.
const neverFocusableSelector = [
  ':disabled',
  'input[type=\'hidden\']',
].join(',');

// A form control is also disabled by an ancestor `<fieldset disabled>`, and focus() refuses it
// even though it carries no attribute of its own - the edit card's ColorPicker is a fieldset.
// `:disabled` above is specified to cover this, but jsdom only implements the directly-disabled
// case, so spell the inherited state out rather than leave it untested.
const formControlSelector = 'button,fieldset,input,optgroup,option,select,textarea';

const isDisabledByAncestorFieldset = (el: HTMLElement): boolean => {
  if (!el.matches(formControlSelector)) {
    return false;
  }

  for (let node = el.parentElement; node; node = node.parentElement) {
    if (node.tagName.toLowerCase() !== 'fieldset' || !node.hasAttribute('disabled')) {
      continue;
    }
    // The contents of a disabled fieldset's first legend stay enabled.
    const firstLegend = Array.from(node.children).find(
      (candidate) => candidate.tagName.toLowerCase() === 'legend'
    );
    if (!firstLegend || !firstLegend.contains(el)) {
      return true;
    }
  }

  return false;
};

// Whether focus() on this element would actually move focus to it.
export const isTabbable = (el: HTMLElement): boolean => {
  if (el.matches(neverFocusableSelector) || isDisabledByAncestorFieldset(el)) {
    return false;
  }

  const tabIndex = el.getAttribute('tabindex');
  const takesFocus = tabIndex === null
    ? el.matches(nativeTabStopSelector)
    : Number(tabIndex) >= 0;

  return takesFocus && isRenderedForFocus(el);
};
