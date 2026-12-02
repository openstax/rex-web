import type { HTMLElement } from '@openstax/types/lib.dom';
import { assertDocument, assertWindow } from '../utils';
import * as utils from './selectionPreservation';

describe('withSelectionPreserved', () => {
  let root: HTMLElement;
  let addRange: jest.Mock;
  let getSelectionSpy: jest.SpyInstance;

  beforeEach(() => {
    root = assertDocument().createElement('div');
    assertDocument().body.appendChild(root);
    addRange = jest.fn();
    const savedRange = {} as any;
    getSelectionSpy = jest.spyOn(assertWindow(), 'getSelection').mockReturnValue({
      addRange,
      getRangeAt: () => ({ cloneRange: () => savedRange }),
      rangeCount: 1,
      removeAllRanges: jest.fn(),
    } as any);
  });

  afterEach(() => {
    getSelectionSpy.mockRestore();
    root.remove();
  });

  const focusNew = (tagName: string, type?: string) => {
    const el = assertDocument().createElement(tagName) as HTMLElement;
    if (type) {
      el.setAttribute('type', type);
    }
    root.appendChild(el);
    el.focus();
    return el;
  };

  it('restores the selection when focus lands on a control with no text caret', () => {
    // ColorPicker moves focus to a radio input while tabbing through the edit form. A radio has no
    // caret to deactivate, so the pending selection must survive - otherwise the highlight the
    // caller is preserving the selection for is lost.
    focusNew('input', 'radio');

    utils.withSelectionPreserved(() => undefined);

    expect(addRange).toHaveBeenCalled();
  });

  it('restores the selection when focus lands on a checkbox or a button input', () => {
    focusNew('input', 'checkbox');
    utils.withSelectionPreserved(() => undefined);
    expect(addRange).toHaveBeenCalledTimes(1);

    focusNew('input', 'submit');
    utils.withSelectionPreserved(() => undefined);
    expect(addRange).toHaveBeenCalledTimes(2);
  });

  it('leaves the selection alone while a text caret is focused', () => {
    // Writing a document selection here deactivates the caret: the field keeps its focus ring but
    // will not accept typing until it is clicked.
    focusNew('textarea');
    utils.withSelectionPreserved(() => undefined);
    expect(addRange).not.toHaveBeenCalled();

    focusNew('input', 'text');
    utils.withSelectionPreserved(() => undefined);
    expect(addRange).not.toHaveBeenCalled();
  });

  it('treats an input with no type as a text field', () => {
    // A missing or unrecognised type falls back to type=text.
    focusNew('input');

    utils.withSelectionPreserved(() => undefined);

    expect(addRange).not.toHaveBeenCalled();
  });
});
