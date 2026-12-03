import type { HTMLElement } from '@openstax/types/lib.dom';
import { assertDocument } from '../utils';
import * as utils from './tabbable';

describe('focusableItemQuery', () => {
  it('is a valid CSS selector', () => {
    const div = assertDocument().createElement('div');

    // Add various focusable elements
    const btn = assertDocument().createElement('button');
    const input = assertDocument().createElement('input');
    const link = assertDocument().createElement('a');
    link.href = 'https://example.com';
    const select = assertDocument().createElement('select');
    const textarea = assertDocument().createElement('textarea');

    div.appendChild(btn);
    div.appendChild(input);
    div.appendChild(link);
    div.appendChild(select);
    div.appendChild(textarea);

    const focusable = Array.from(div.querySelectorAll(utils.focusableItemQuery))
      .filter((el: any) => !el.disabled && el.tabIndex !== -1);

    expect(focusable.length).toBe(5);
    expect(focusable).toContain(btn);
    expect(focusable).toContain(input);
    expect(focusable).toContain(link);
    expect(focusable).toContain(select);
    expect(focusable).toContain(textarea);
  });

  it('excludes disabled elements', () => {
    const div = assertDocument().createElement('div');

    const btn = assertDocument().createElement('button');
    const disabledBtn = assertDocument().createElement('button');
    disabledBtn.disabled = true;

    div.appendChild(btn);
    div.appendChild(disabledBtn);

    const focusable = Array.from(div.querySelectorAll(utils.focusableItemQuery))
      .filter((el: any) => !el.disabled && el.tabIndex !== -1);

    expect(focusable.length).toBe(1);
    expect(focusable).toContain(btn);
    expect(focusable).not.toContain(disabledBtn);
  });

  it('includes iframes unless their tabindex is -1', () => {
    const div = assertDocument().createElement('div');

    const frame = assertDocument().createElement('iframe');
    const notTabbableFrame = assertDocument().createElement('iframe');
    notTabbableFrame.tabIndex = -1;

    div.appendChild(frame);
    div.appendChild(notTabbableFrame);

    const focusable = Array.from(div.querySelectorAll(utils.focusableItemQuery));

    expect(focusable).toEqual([frame]);
  });

  it('excludes tabindex=-1 elements', () => {
    const div = assertDocument().createElement('div');

    const btn = assertDocument().createElement('button');
    const notTabbableBtn = assertDocument().createElement('button');
    notTabbableBtn.tabIndex = -1;

    div.appendChild(btn);
    div.appendChild(notTabbableBtn);

    const focusable = Array.from(div.querySelectorAll(utils.focusableItemQuery))
      .filter((el: any) => el.tabIndex !== -1);

    expect(focusable.length).toBe(1);
    expect(focusable).toContain(btn);
    expect(focusable).not.toContain(notTabbableBtn);
  });

  it('includes tabindex >= 0 elements', () => {
    const div = assertDocument().createElement('div');

    const span = assertDocument().createElement('span');
    span.tabIndex = 0;

    div.appendChild(span);

    const focusable = div.querySelectorAll(utils.focusableItemQuery);

    expect(focusable.length).toBe(1);
    expect(Array.from(focusable)).toContain(span);
  });
});

describe('isTabbable', () => {
  let root: HTMLElement;

  beforeEach(() => {
    root = assertDocument().createElement('div');
    assertDocument().body.appendChild(root);
  });

  afterEach(() => root.remove());

  const append = <T extends HTMLElement>(el: T, parent: HTMLElement = root) => {
    parent.appendChild(el);
    return el;
  };

  it('accepts natively tabbable controls', () => {
    const link = append(assertDocument().createElement('a'));
    link.setAttribute('href', '#somewhere');

    expect(utils.isTabbable(append(assertDocument().createElement('button')))).toBe(true);
    expect(utils.isTabbable(append(assertDocument().createElement('input')))).toBe(true);
    expect(utils.isTabbable(append(assertDocument().createElement('select')))).toBe(true);
    expect(utils.isTabbable(append(assertDocument().createElement('textarea')))).toBe(true);
    expect(utils.isTabbable(append(assertDocument().createElement('summary')))).toBe(true);
    expect(utils.isTabbable(link)).toBe(true);
  });

  it('rejects elements that match tabbableElementsSelector but never take Tab focus', () => {
    // `ol` is in tabbableElementsSelector only so modals can un-tab the ToC in Firefox, and an
    // anchor without href / a bare object are not tab stops either. focus() on any of them is a
    // no-op, so they must not be chosen as Tab targets.
    expect(utils.isTabbable(append(assertDocument().createElement('ol')))).toBe(false);
    expect(utils.isTabbable(append(assertDocument().createElement('object')))).toBe(false);
    expect(utils.isTabbable(append(assertDocument().createElement('a')))).toBe(false);
    expect(utils.isTabbable(append(assertDocument().createElement('div')))).toBe(false);
  });

  it('rejects disabled and negative-tabindex controls, accepts a positive tabindex', () => {
    const disabled = append(assertDocument().createElement('button'));
    disabled.setAttribute('disabled', 'disabled');
    const removedFromTabOrder = append(assertDocument().createElement('button'));
    removedFromTabOrder.setAttribute('tabindex', '-1');
    const span = append(assertDocument().createElement('span'));
    span.setAttribute('tabindex', '0');

    expect(utils.isTabbable(disabled)).toBe(false);
    expect(utils.isTabbable(removedFromTabOrder)).toBe(false);
    expect(utils.isTabbable(span)).toBe(true);
  });

  it('rejects controls hidden by CSS, including via an ancestor', () => {
    const hidden = append(assertDocument().createElement('button'));
    hidden.style.display = 'none';
    const invisible = append(assertDocument().createElement('button'));
    invisible.style.visibility = 'hidden';

    const hiddenParent = append(assertDocument().createElement('div'));
    hiddenParent.style.display = 'none';
    const inHiddenParent = append(assertDocument().createElement('button'), hiddenParent);

    expect(utils.isTabbable(hidden)).toBe(false);
    expect(utils.isTabbable(invisible)).toBe(false);
    expect(utils.isTabbable(inHiddenParent)).toBe(false);
  });

  it('rejects controls inside a closed details, but not its summary or an open details', () => {
    // REX wraps every exercise solution in a closed <details> (wrapSolutions), and a closed
    // details hides its content without changing the descendants' own computed styles, so this
    // cannot be caught by the style walk.
    const makeSolution = (open: boolean) => {
      const details = append(assertDocument().createElement('details'));
      if (open) {
        details.setAttribute('open', 'open');
      }
      const summary = assertDocument().createElement('summary');
      const section = assertDocument().createElement('section');
      const link = assertDocument().createElement('a');
      link.setAttribute('href', '#solution');
      section.appendChild(link);
      details.append(summary, section);
      return { link, summary };
    };

    const closed = makeSolution(false);
    const open = makeSolution(true);

    expect(utils.isTabbable(closed.link)).toBe(false);
    expect(utils.isTabbable(closed.summary)).toBe(true);
    expect(utils.isTabbable(open.link)).toBe(true);
    expect(utils.isTabbable(open.summary)).toBe(true);
  });

  it('rejects a second summary and nested content under a closed details', () => {
    const details = append(assertDocument().createElement('details'));
    const summary = assertDocument().createElement('summary');
    // Only the first direct summary is the disclosure widget; a later one is hidden content.
    const laterSummary = assertDocument().createElement('summary');
    const openInnerDetails = assertDocument().createElement('details');
    openInnerDetails.setAttribute('open', 'open');
    const nestedButton = assertDocument().createElement('button');
    openInnerDetails.appendChild(nestedButton);
    details.append(summary, laterSummary, openInnerDetails);

    expect(utils.isTabbable(summary)).toBe(true);
    expect(utils.isTabbable(laterSummary)).toBe(false);
    // An open details nested inside a closed one is still hidden by the outer one.
    expect(utils.isTabbable(nestedButton)).toBe(false);
  });

  it('rejects disabled and hidden controls even when they carry a positive tabindex', () => {
    // tabbableElementsSelector reaches these through its generic `[tabindex]` arm, and focus()
    // refuses them regardless of the attribute.
    const disabledWithTabIndex = append(assertDocument().createElement('button'));
    disabledWithTabIndex.setAttribute('disabled', 'disabled');
    disabledWithTabIndex.setAttribute('tabindex', '0');

    const hiddenInputWithTabIndex = append(assertDocument().createElement('input'));
    hiddenInputWithTabIndex.setAttribute('type', 'hidden');
    hiddenInputWithTabIndex.setAttribute('tabindex', '0');

    const disabledInputWithTabIndex = append(assertDocument().createElement('input'));
    disabledInputWithTabIndex.setAttribute('disabled', 'disabled');
    disabledInputWithTabIndex.setAttribute('tabindex', '2');

    expect(utils.isTabbable(disabledWithTabIndex)).toBe(false);
    expect(utils.isTabbable(hiddenInputWithTabIndex)).toBe(false);
    expect(utils.isTabbable(disabledInputWithTabIndex)).toBe(false);
  });

  it('rejects controls that inherit disabled from an ancestor fieldset', () => {
    // A control under <fieldset disabled> carries no disabled attribute of its own, but the
    // browser still refuses focus() on it. The edit card's ColorPicker is a fieldset.
    const disabledFieldset = append(assertDocument().createElement('fieldset'));
    disabledFieldset.setAttribute('disabled', 'disabled');
    const inheritedButton = assertDocument().createElement('button');
    const inheritedInput = assertDocument().createElement('input');
    const withTabIndex = assertDocument().createElement('span');
    withTabIndex.setAttribute('tabindex', '0');
    disabledFieldset.append(inheritedButton, inheritedInput, withTabIndex);

    const enabledFieldset = append(assertDocument().createElement('fieldset'));
    const enabledButton = assertDocument().createElement('button');
    enabledFieldset.appendChild(enabledButton);

    expect(utils.isTabbable(inheritedButton)).toBe(false);
    expect(utils.isTabbable(inheritedInput)).toBe(false);
    expect(utils.isTabbable(disabledFieldset)).toBe(false);
    expect(utils.isTabbable(enabledButton)).toBe(true);
    // A plain element with tabindex is not a form control, so it is unaffected by the fieldset.
    expect(utils.isTabbable(withTabIndex)).toBe(true);
  });

  it('keeps controls in a disabled fieldset\'s first legend tabbable', () => {
    // Per spec the first legend's contents stay enabled, so its controls are still tab stops.
    const disabledFieldset = append(assertDocument().createElement('fieldset'));
    disabledFieldset.setAttribute('disabled', 'disabled');
    const legend = assertDocument().createElement('legend');
    const legendButton = assertDocument().createElement('button');
    legend.appendChild(legendButton);
    const laterLegend = assertDocument().createElement('legend');
    const laterLegendButton = assertDocument().createElement('button');
    laterLegend.appendChild(laterLegendButton);
    disabledFieldset.append(legend, laterLegend);

    expect(utils.isTabbable(legendButton)).toBe(true);
    expect(utils.isTabbable(laterLegendButton)).toBe(false);
  });

  it('rejects a hidden input with no tabindex', () => {
    const hiddenInput = append(assertDocument().createElement('input'));
    hiddenInput.setAttribute('type', 'hidden');

    expect(utils.isTabbable(hiddenInput)).toBe(false);
  });

  it('rejects detached elements', () => {
    expect(utils.isTabbable(assertDocument().createElement('button'))).toBe(false);
    expect(utils.isRenderedForFocus(assertDocument().createElement('button'))).toBe(false);
  });
});
