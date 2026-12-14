import type { KeyboardEvent, HTMLElement } from '@openstax/types/lib.dom';
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { Tree, TreeItem, TreeItemContent } from 'react-aria-components';
import renderer from 'react-test-renderer';
import { runHooks } from '../../test/utils';
import * as utils from '.';
import { createTrapTab } from './focusTrap';
import { assertDocument, assertWindow } from '../utils';

afterEach(() => {
  assertDocument().body.innerHTML = '';
});

describe('useFocusTrap', () => {
  let originalActiveElementDescriptor: PropertyDescriptor | undefined;

  beforeEach(() => {
    // Capture the original activeElement descriptor to restore it later
    originalActiveElementDescriptor = Object.getOwnPropertyDescriptor(document, 'activeElement');
  });

  afterEach(() => {
    // Restore the original activeElement descriptor or remove test overrides
    if (originalActiveElementDescriptor) {
      Object.defineProperty(document, 'activeElement', originalActiveElementDescriptor);
    } else {
      // If there was no own-property descriptor originally, remove any override created during the test
      delete (document as any).activeElement;
    }
  });

  it('short circuits if no ref element', () => {
    const Component = () => {
      const ref = React.useRef<HTMLElement | null>(null);
      utils.useFocusTrap(ref);
      return <div />;
    };

    const createComponent = () => {
      const component = renderer.create(<Component />);
      runHooks(renderer);
      renderer.act(() => {
        component.unmount();
      });
    };
    expect(createComponent).not.toThrow();
  });

  it('attaches listeners to container element', () => {
    const container = assertDocument().createElement('div');
    assertDocument().body.appendChild(container);
    const b = assertDocument().createElement('button');
    container.appendChild(b);
    const addEventListenerSpy = jest.spyOn(container, 'addEventListener');
    const removeEventListenerSpy = jest.spyOn(container, 'removeEventListener');

    const Component = () => {
      const ref = React.useRef<HTMLElement | null>(container);
      utils.useFocusTrap(ref);
      return <div />;
    };

    const tr = renderer.create(<Component />);
    runHooks(renderer);

    expect(addEventListenerSpy).toHaveBeenCalledWith('keydown', expect.any(Function), true);

    renderer.act(() => {
      tr.unmount();
    });

    expect(removeEventListenerSpy).toHaveBeenCalledWith('keydown', expect.any(Function), true);

    addEventListenerSpy.mockRestore();
    removeEventListenerSpy.mockRestore();
  });
  it('does not attach listeners when disabled', () => {
    const container = assertDocument().createElement('div');
    assertDocument().body.appendChild(container);
    const b = assertDocument().createElement('button');
    container.appendChild(b);
    const addEventListenerSpy = jest.spyOn(container, 'addEventListener');

    const Component = () => {
      const ref = React.useRef<HTMLElement | null>(container);
      utils.useFocusTrap(ref, { isEnabled: false });
      return <div />;
    };

    renderer.create(<Component />);
    runHooks(renderer);

    expect(addEventListenerSpy).not.toHaveBeenCalledWith('keydown', expect.any(Function), true);

    addEventListenerSpy.mockRestore();
  });
  it('auto-focuses first focusable element on mount', () => {
    const container = assertDocument().createElement('div');
    assertDocument().body.appendChild(container);
    const btn1 = assertDocument().createElement('button');
    const btn2 = assertDocument().createElement('button');
    const focusSpy = jest.spyOn(btn1, 'focus');

    Object.defineProperty(btn1, 'offsetHeight', {
      value: 1000,
      writable: false,
    });
    Object.defineProperty(btn2, 'offsetHeight', {
      value: 1000,
      writable: false,
    });

    container.appendChild(btn1);
    container.appendChild(btn2);

    // Mock activeElement to return body (no focus yet)
    const docBody = assertDocument().body;
    Object.defineProperty(document, 'activeElement', {
      value: docBody,
      writable: false,
      configurable: true,
    });

    const Component = () => {
      const ref = React.useRef<HTMLElement | null>(container);
      utils.useFocusTrap(ref, { autoFocus: true });
      return <div />;
    };

    renderer.act(() => {
      renderer.create(<Component />);
    });

    expect(focusSpy).toHaveBeenCalled();

    focusSpy.mockRestore();
  });
  it('preserves selection when auto-focusing on mount', () => {
    const container = assertDocument().createElement('div');
    assertDocument().body.appendChild(container);
    const btn = assertDocument().createElement('button');

    Object.defineProperty(btn, 'offsetHeight', {
      value: 1000,
      writable: false,
    });

    container.appendChild(btn);

    const mockRange = {
      cloneRange: jest.fn(function(this: any) {
        return this;
      }),
    } as any;

    const mockSelection = {
      rangeCount: 1,
      getRangeAt: jest.fn(() => mockRange),
      removeAllRanges: jest.fn(),
      addRange: jest.fn(),
    } as any;

    const getSelectionSpy = jest.spyOn(assertWindow(), 'getSelection').mockReturnValue(mockSelection);

    const docBody = assertDocument().body;
    Object.defineProperty(document, 'activeElement', {
      value: docBody,
      writable: false,
      configurable: true,
    });

    const Component = () => {
      const ref = React.useRef<HTMLElement | null>(container);
      utils.useFocusTrap(ref, { autoFocus: true });
      return <div />;
    };

    renderer.act(() => {
      renderer.create(<Component />);
    });

    // Should have saved and restored selection when auto-focusing
    expect(getSelectionSpy).toHaveBeenCalled();
    expect(mockRange.cloneRange).toHaveBeenCalled();
    expect(mockSelection.removeAllRanges).toHaveBeenCalled();
    expect(mockSelection.addRange).toHaveBeenCalledWith(mockRange);

    getSelectionSpy.mockRestore();
  });
  it('does not steal focus if element already has focus', () => {
    const container = assertDocument().createElement('div');
    assertDocument().body.appendChild(container);
    const btn = assertDocument().createElement('button');

    Object.defineProperty(btn, 'offsetHeight', {
      value: 1000,
      writable: false,
    });

    container.appendChild(btn);
    const focusSpy = jest.spyOn(btn, 'focus');

    // Mock activeElement to return container (already has focus)
    Object.defineProperty(document, 'activeElement', {
      value: container,
      writable: false,
      configurable: true,
    });

    const Component = () => {
      const ref = React.useRef<HTMLElement | null>(container);
      utils.useFocusTrap(ref, { autoFocus: true });
      return <div />;
    };

    renderer.act(() => {
      renderer.create(<Component />);
    });

    // Should NOT focus because container already has focus
    expect(focusSpy).not.toHaveBeenCalled();

    focusSpy.mockRestore();
  });
  it('handles SSR errors gracefully', () => {
    const container = assertDocument().createElement('div');
    assertDocument().body.appendChild(container);
    const btn = assertDocument().createElement('button');

    container.appendChild(btn);

    const getSelectionSpy = jest.spyOn(assertWindow(), 'getSelection').mockImplementation(() => {
      throw new Error('Window not available');
    });

    const docBody = assertDocument().body;
    Object.defineProperty(document, 'activeElement', {
      value: docBody,
      writable: false,
      configurable: true,
    });

    const Component = () => {
      const ref = React.useRef<HTMLElement | null>(container);
      utils.useFocusTrap(ref, { autoFocus: true });
      return <div />;
    };

    // Should not throw even with getSelection error
    expect(() => {
      renderer.act(() => {
        renderer.create(<Component />);
      });
    }).not.toThrow();

    getSelectionSpy.mockRestore();
  });
  it('handles null selection when auto-focusing', () => {
    const container = assertDocument().createElement('div');
    assertDocument().body.appendChild(container);
    const btn = assertDocument().createElement('button');

    Object.defineProperty(btn, 'offsetHeight', {
      value: 1000,
      writable: false,
    });

    container.appendChild(btn);
    const focusSpy = jest.spyOn(btn, 'focus');

    const mockRange = {
      cloneRange: jest.fn(function(this: any) {
        return this;
      }),
    } as any;

    const mockSelection = {
      rangeCount: 1,
      getRangeAt: jest.fn(() => mockRange),
      removeAllRanges: jest.fn(),
      addRange: jest.fn(),
    } as any;

    let callCount = 0;
    const getSelectionSpy = jest.spyOn(assertWindow(), 'getSelection').mockImplementation(() => {
      callCount++;
      // Return valid selection for the first call (to save the range)
      // Return null for subsequent calls (to test the null handling in restoration)
      if (callCount === 1) {
        return mockSelection;
      }
      return null;
    });

    const docBody = assertDocument().body;
    Object.defineProperty(document, 'activeElement', {
      value: docBody,
      writable: false,
      configurable: true,
    });

    const Component = () => {
      const ref = React.useRef<HTMLElement | null>(container);
      utils.useFocusTrap(ref, { autoFocus: true });
      return <div />;
    };

    // Should not throw even when getSelection returns null
    expect(() => {
      renderer.act(() => {
        renderer.create(<Component />);
      });
    }).not.toThrow();

    // Should still focus the element
    expect(focusSpy).toHaveBeenCalled();

    getSelectionSpy.mockRestore();
    focusSpy.mockRestore();
  });

  it('skips auto-focus when no focusable elements exist', () => {
    const container = assertDocument().createElement('div');
    assertDocument().body.appendChild(container);
    // Add only non-focusable elements
    const div = assertDocument().createElement('div');
    const span = assertDocument().createElement('span');
    container.appendChild(div);
    container.appendChild(span);

    const docBody = assertDocument().body;
    Object.defineProperty(document, 'activeElement', {
      value: docBody,
      writable: false,
      configurable: true,
    });

    const getSelectionSpy = jest.spyOn(assertWindow(), 'getSelection').mockReturnValue({
      rangeCount: 0,
    } as any);

    const Component = () => {
      const ref = React.useRef<HTMLElement | null>(container);
      utils.useFocusTrap(ref, { autoFocus: true });
      return <div />;
    };

    // Should not throw even when there are no focusable elements
    expect(() => {
      renderer.act(() => {
        renderer.create(<Component />);
      });
    }).not.toThrow();

    // getSelection is called to save selection, but focus() should not be called
    // because there are no focusable elements to focus
    expect(getSelectionSpy).toHaveBeenCalled();

    getSelectionSpy.mockRestore();
  });
});

describe('createTrapTab', () => {
  let trapTab: ReturnType<typeof createTrapTab>;
  const htmlElement = assertDocument().createElement('div');
  const preventDefault = jest.fn();
  const d = assertDocument().createElement('div');
  const b = assertDocument().createElement('button');
  const i = assertDocument().createElement('input');
  let originalActiveElementDescriptor: PropertyDescriptor | undefined;

  htmlElement.appendChild(d); // not focusable
  htmlElement.appendChild(b);
  htmlElement.appendChild(i);

  Object.defineProperty(b, 'offsetHeight', {
    value: 1000,
    writable: false,
  });
  Object.defineProperty(i, 'offsetWidth', {
    value: 1000,
    writable: false,
  });

  beforeEach(() => {
    assertDocument().body.appendChild(htmlElement);
    preventDefault.mockClear();
    trapTab = createTrapTab(htmlElement);
    // Capture the original activeElement descriptor to restore it later
    originalActiveElementDescriptor = Object.getOwnPropertyDescriptor(document, 'activeElement');
  });

  afterEach(() => {
    // Restore the original activeElement descriptor or remove test overrides
    if (originalActiveElementDescriptor) {
      Object.defineProperty(document, 'activeElement', originalActiveElementDescriptor);
    } else {
      // If there was no own-property descriptor originally, remove any override created during the test
      delete (document as any).activeElement;
    }
  });
  it('ignores non-Tab events', () => {
    trapTab({ key: 'a' } as KeyboardEvent);
  });
  it('tabs forward (wrap around)', () => {
    b.focus = jest.fn();
    Object.defineProperty(document, 'activeElement', { value: i, writable: false, configurable: true });
    trapTab({ key: 'Tab', preventDefault } as unknown as KeyboardEvent);
    expect(b.focus).toHaveBeenCalled();
    expect(preventDefault).toHaveBeenCalled();
  });
  it('tabs backward (wrap around)', () => {
    i.focus = jest.fn();
    Object.defineProperty(document, 'activeElement', { value: b, writable: false, configurable: true });
    preventDefault.mockClear();
    trapTab({ key: 'Tab', shiftKey: true, preventDefault } as unknown as KeyboardEvent);
    expect(i.focus).toHaveBeenCalled();
    expect(preventDefault).toHaveBeenCalled();
  });
  it('tabs normally otherwise', () => {
    preventDefault.mockClear();

    Object.defineProperty(document, 'activeElement', { value: b, writable: false, configurable: true });
    trapTab({ key: 'Tab', preventDefault } as unknown as KeyboardEvent);

    Object.defineProperty(document, 'activeElement', { value: i, writable: false, configurable: true });
    trapTab({ key: 'Tab', shiftKey: true, preventDefault } as unknown as KeyboardEvent);
    expect(preventDefault).not.toHaveBeenCalled();
  });
  it('brings focus back from outside', () => {
    const outsideEl = assertDocument().createElement('button');
    b.focus = jest.fn();
    expect(b.focus).not.toHaveBeenCalled();
    Object.defineProperty(document, 'activeElement', { value: outsideEl, writable: false, configurable: true });
    preventDefault.mockClear();
    trapTab({ key: 'Tab', shiftKey: true, preventDefault } as unknown as KeyboardEvent);
    expect(b.focus).toHaveBeenCalled();
    expect(preventDefault).toHaveBeenCalled();
  });
  it('returns noop when given no valid containers', () => {
    const result = createTrapTab({} as HTMLElement);
    expect(result({ key: 'Tab' } as KeyboardEvent)).toBeNull();
  });
  it('short circuits when no focusable elements', () => {
    const emptyEl = assertDocument().createElement('div');

    trapTab = createTrapTab(emptyEl);
    trapTab({ key: 'Tab', shiftKey: true, preventDefault } as unknown as KeyboardEvent);
  });
  it('picks up dynamically added focusable elements', () => {
    const newBtn = assertDocument().createElement('button');
    Object.defineProperty(newBtn, 'offsetHeight', { value: 100, writable: false });
    htmlElement.appendChild(newBtn);

    newBtn.focus = jest.fn();
    Object.defineProperty(document, 'activeElement', { value: i, writable: false, configurable: true });
    preventDefault.mockClear();
    trapTab({ key: 'Tab', preventDefault } as unknown as KeyboardEvent);
    // newBtn is now the last focusable element, so tabbing from i (previously last) should not wrap
    expect(preventDefault).not.toHaveBeenCalled();

    // But tabbing from newBtn (new last) should wrap to first
    Object.defineProperty(document, 'activeElement', { value: newBtn, writable: false, configurable: true });
    b.focus = jest.fn();
    trapTab({ key: 'Tab', preventDefault } as unknown as KeyboardEvent);
    expect(b.focus).toHaveBeenCalled();
    expect(preventDefault).toHaveBeenCalled();

    htmlElement.removeChild(newBtn);
  });
  it('handles dynamically removed focusable elements', () => {
    htmlElement.removeChild(i);

    // Now b is both first and last, so tabbing forward from b should wrap to b
    b.focus = jest.fn();
    Object.defineProperty(document, 'activeElement', { value: b, writable: false, configurable: true });
    preventDefault.mockClear();
    trapTab({ key: 'Tab', preventDefault } as unknown as KeyboardEvent);
    expect(b.focus).toHaveBeenCalled();
    expect(preventDefault).toHaveBeenCalled();

    htmlElement.appendChild(i);
  });
  it('handles all focusable elements removed after creation', () => {
    htmlElement.removeChild(b);
    htmlElement.removeChild(i);

    preventDefault.mockClear();
    trapTab({ key: 'Tab', preventDefault } as unknown as KeyboardEvent);
    expect(preventDefault).not.toHaveBeenCalled();

    htmlElement.appendChild(b);
    htmlElement.appendChild(i);
  });
  it('preserves text selection when tab wraps around', () => {
    // Mock window.getSelection
    const mockRange = {
      cloneRange: jest.fn(function(this: any) {
        return this;
      }),
    } as any;

    const mockSelection = {
      rangeCount: 1,
      getRangeAt: jest.fn(() => mockRange),
      removeAllRanges: jest.fn(),
      addRange: jest.fn(),
    } as any;

    const getSelectionSpy = jest.spyOn(assertWindow(), 'getSelection').mockReturnValue(mockSelection);

    // Tab forward from the last element (should wrap)
    Object.defineProperty(document, 'activeElement', { value: i, writable: false, configurable: true });
    // Focusing the button moves activeElement off the input (as a real browser would)
    // so restoreTextSelection's editable-field guard lets the selection be restored.
    b.focus = jest.fn(() => {
      Object.defineProperty(document, 'activeElement', { value: b, writable: false, configurable: true });
    });
    preventDefault.mockClear();

    trapTab({ key: 'Tab', preventDefault } as unknown as KeyboardEvent);

    // Should have saved and restored selection
    expect(getSelectionSpy).toHaveBeenCalled();
    expect(mockRange.cloneRange).toHaveBeenCalled();
    expect(mockSelection.removeAllRanges).toHaveBeenCalled();
    expect(mockSelection.addRange).toHaveBeenCalledWith(mockRange);
    expect(b.focus).toHaveBeenCalled();

    getSelectionSpy.mockRestore();
  });
  it('preserves text selection during normal tab navigation', () => {
    const mockRange = {
      cloneRange: jest.fn(function(this: any) {
        return this;
      }),
    } as any;

    const mockSelection = {
      rangeCount: 1,
      getRangeAt: jest.fn(() => mockRange),
      removeAllRanges: jest.fn(),
      addRange: jest.fn(),
    } as any;

    const getSelectionSpy = jest.spyOn(assertWindow(), 'getSelection').mockReturnValue(mockSelection);
    const rafSpy = jest.spyOn(assertWindow(), 'requestAnimationFrame').mockImplementation((cb: any) => {
      cb();
      return 1;
    });

    // Tab within the container (should not prevent default)
    Object.defineProperty(document, 'activeElement', { value: b, writable: false, configurable: true });
    preventDefault.mockClear();

    trapTab({ key: 'Tab', preventDefault } as unknown as KeyboardEvent);

    // Should schedule restoration via requestAnimationFrame
    expect(rafSpy).toHaveBeenCalled();
    expect(mockSelection.removeAllRanges).toHaveBeenCalled();
    expect(mockSelection.addRange).toHaveBeenCalledWith(mockRange);
    expect(preventDefault).not.toHaveBeenCalled();

    getSelectionSpy.mockRestore();
    rafSpy.mockRestore();
  });
  it('handles no selection gracefully', () => {
    const mockSelection = {
      rangeCount: 0,
      getRangeAt: jest.fn(),
    } as any;

    const getSelectionSpy = jest.spyOn(assertWindow(), 'getSelection').mockReturnValue(mockSelection);

    // Tab forward from the last element
    Object.defineProperty(document, 'activeElement', { value: i, writable: false, configurable: true });
    b.focus = jest.fn();
    preventDefault.mockClear();

    trapTab({ key: 'Tab', preventDefault } as unknown as KeyboardEvent);

    // Should not throw even with no selection
    expect(b.focus).toHaveBeenCalled();
    expect(preventDefault).toHaveBeenCalled();

    getSelectionSpy.mockRestore();
  });
  it('restores selection from outside focus', () => {
    const mockRange = {
      cloneRange: jest.fn(function(this: any) {
        return this;
      }),
    } as any;

    const mockSelection = {
      rangeCount: 1,
      getRangeAt: jest.fn(() => mockRange),
      removeAllRanges: jest.fn(),
      addRange: jest.fn(),
    } as any;

    const getSelectionSpy = jest.spyOn(assertWindow(), 'getSelection').mockReturnValue(mockSelection);

    const outsideEl = assertDocument().createElement('button');
    b.focus = jest.fn();
    preventDefault.mockClear();

    // Focus is outside the container
    Object.defineProperty(document, 'activeElement', { value: outsideEl, writable: false, configurable: true });

    trapTab({ key: 'Tab', shiftKey: true, preventDefault } as unknown as KeyboardEvent);

    // Should restore selection when bringing focus back
    expect(mockSelection.removeAllRanges).toHaveBeenCalled();
    expect(mockSelection.addRange).toHaveBeenCalledWith(mockRange);
    expect(b.focus).toHaveBeenCalled();

    getSelectionSpy.mockRestore();
  });
  it('handles null selection gracefully when restoring', () => {
    const mockRange = {
      cloneRange: jest.fn(function(this: any) {
        return this;
      }),
    } as any;

    const mockSelection = {
      rangeCount: 1,
      getRangeAt: jest.fn(() => mockRange),
      removeAllRanges: jest.fn(),
      addRange: jest.fn(),
    } as any;

    let callCount = 0;
    const getSelectionSpy = jest.spyOn(assertWindow(), 'getSelection').mockImplementation(() => {
      callCount++;
      // Return valid selection for the first call (to save the range in createTrapTab)
      // Return null for subsequent calls (to test the null handling in restoration)
      if (callCount === 1) {
        return mockSelection;
      }
      return null;
    });

    // Create a new trapTab to capture the initial selection
    const newTrapTab = createTrapTab(htmlElement);

    // Tab forward from the last element (should trigger restoration with null selection)
    Object.defineProperty(document, 'activeElement', { value: i, writable: false, configurable: true });
    b.focus = jest.fn();
    preventDefault.mockClear();

    newTrapTab({ key: 'Tab', preventDefault } as unknown as KeyboardEvent);

    // Should still focus even if getSelection returns null on restoration
    expect(b.focus).toHaveBeenCalled();
    expect(preventDefault).toHaveBeenCalled();

    getSelectionSpy.mockRestore();
  });

  it('uses setTimeout fallback when requestAnimationFrame is not available', () => {
    const mockRange = {
      cloneRange: jest.fn(function(this: any) {
        return this;
      }),
    } as any;

    const mockSelection = {
      rangeCount: 1,
      getRangeAt: jest.fn(() => mockRange),
      removeAllRanges: jest.fn(),
      addRange: jest.fn(),
    } as any;

    const getSelectionSpy = jest.spyOn(assertWindow(), 'getSelection').mockReturnValue(mockSelection);

    // Mock requestAnimationFrame to be undefined
    const originalRAF = assertWindow().requestAnimationFrame;
    Object.defineProperty(assertWindow(), 'requestAnimationFrame', {
      value: undefined,
      writable: true,
      configurable: true,
    });

    const setTimeoutSpy = jest.spyOn(assertWindow(), 'setTimeout').mockImplementation((cb: any) => {
      cb();
      return 1 as any;
    });

    // Tab within the container (should not prevent default)
    Object.defineProperty(document, 'activeElement', { value: b, writable: false, configurable: true });
    preventDefault.mockClear();

    trapTab({ key: 'Tab', preventDefault } as unknown as KeyboardEvent);

    // Should schedule restoration via setTimeout fallback
    expect(setTimeoutSpy).toHaveBeenCalledWith(expect.any(Function), 0);
    expect(mockSelection.removeAllRanges).toHaveBeenCalled();
    expect(mockSelection.addRange).toHaveBeenCalledWith(mockRange);
    expect(preventDefault).not.toHaveBeenCalled();

    // Restore original requestAnimationFrame
    Object.defineProperty(assertWindow(), 'requestAnimationFrame', {
      value: originalRAF,
      writable: true,
      configurable: true,
    });

    getSelectionSpy.mockRestore();
    setTimeoutSpy.mockRestore();
  });

  it('returns noop handler when containers list is empty', () => {
    // When no valid containers are passed, createTrapTab should skip
    // calling assertWindow() and return a noop function immediately.
    const result = createTrapTab();

    // Should return null when handler is called
    expect(result({ key: 'Tab' } as KeyboardEvent)).toBeNull();
  });

  it('does nothing when no focusable elements in container', () => {
    const emptyContainer = assertDocument().createElement('div');
    const nonFocusableDiv = assertDocument().createElement('div');
    emptyContainer.appendChild(nonFocusableDiv);

    const emptyTrapTab = createTrapTab(emptyContainer);

    // Should not throw when there are no focusable elements
    expect(() => {
      emptyTrapTab({ key: 'Tab', preventDefault } as unknown as KeyboardEvent);
    }).not.toThrow();

    // preventDefault should not be called since we short-circuit
    expect(preventDefault).not.toHaveBeenCalled();
  });
});

describe('Tab stops in a trap', () => {
  const doc = assertDocument();
  let first: HTMLElement;
  let second: HTMLElement;

  const tab = (trap: ReturnType<typeof createTrapTab>, shiftKey = false) => {
    const preventDefault = jest.fn();
    trap({ key: 'Tab', shiftKey, preventDefault, stopPropagation: jest.fn() } as unknown as KeyboardEvent);
    return preventDefault;
  };

  const addButton = (parent: HTMLElement, configure: (el: HTMLElement) => void = () => undefined) => {
    const button = doc.createElement('button');
    configure(button);
    parent.appendChild(button);
    return button;
  };

  beforeEach(() => {
    first = doc.createElement('div');
    second = doc.createElement('div');
    doc.body.append(first, second);
  });

  it('wraps past a last element that is hidden', () => {
    const a = addButton(first);
    const b = addButton(first);
    addButton(first, (el) => { el.style.display = 'none'; });
    const trap = createTrapTab(first);

    b.focus();
    const preventDefault = tab(trap);

    expect(doc.activeElement).toBe(a);
    expect(preventDefault).toHaveBeenCalled();
  });

  it('wraps past a last element with tabindex -1', () => {
    const a = addButton(first);
    const b = addButton(first);
    addButton(first, (el) => { el.tabIndex = -1; });
    const trap = createTrapTab(first);

    b.focus();
    tab(trap);

    expect(doc.activeElement).toBe(a);
  });

  it('wraps backward past a first element that cannot take focus', () => {
    addButton(first, (el) => { el.tabIndex = -1; });
    const a = addButton(first);
    const b = addButton(first);
    const trap = createTrapTab(first);

    a.focus();
    const preventDefault = tab(trap, true);

    expect(doc.activeElement).toBe(b);
    expect(preventDefault).toHaveBeenCalled();
  });

  it('leaves Tab to the browser between the ends', () => {
    addButton(first);
    const middle = addButton(first);
    addButton(first);
    const trap = createTrapTab(first);

    middle.focus();
    const preventDefault = tab(trap);

    expect(preventDefault).not.toHaveBeenCalled();
    expect(doc.activeElement).toBe(middle);
  });

  describe('when focus is on an element that is not a tab stop', () => {
    const addTarget = (parent: HTMLElement) => {
      const target = doc.createElement('div');
      target.tabIndex = -1;
      parent.appendChild(target);
      return target;
    };

    it('leaves Shift+Tab and Tab to the browser between the ends', () => {
      addButton(first);
      const target = addTarget(first);
      addButton(first);
      const trap = createTrapTab(first);

      target.focus();

      expect(tab(trap, true)).not.toHaveBeenCalled();
      expect(tab(trap)).not.toHaveBeenCalled();
      expect(doc.activeElement).toBe(target);
    });

    it('leaves Shift+Tab to the browser inside the first tab stop', () => {
      const legend = doc.createElement('legend');
      legend.tabIndex = 0;
      first.appendChild(legend);
      const target = addTarget(legend);
      addButton(first);
      const trap = createTrapTab(first);

      target.focus();

      expect(tab(trap, true)).not.toHaveBeenCalled();
    });

    it('wraps Shift+Tab from before the first tab stop', () => {
      const target = addTarget(first);
      addButton(first);
      const last = addButton(first);
      const trap = createTrapTab(first);

      target.focus();
      const preventDefault = tab(trap, true);

      expect(doc.activeElement).toBe(last);
      expect(preventDefault).toHaveBeenCalled();
    });

    it('wraps Tab from after the last tab stop', () => {
      const firstButton = addButton(first);
      addButton(first);
      const target = addTarget(first);
      const trap = createTrapTab(first);

      target.focus();
      const preventDefault = tab(trap);

      expect(doc.activeElement).toBe(firstButton);
      expect(preventDefault).toHaveBeenCalled();
    });

    it('wraps Tab from a grid that has nothing tabbable in it, once focus is past the last tab stop', () => {
      addButton(first);
      const grid = doc.createElement('div');
      grid.setAttribute('role', 'grid');
      grid.setAttribute('data-rac', '');
      first.appendChild(grid);
      const cell = addTarget(grid);
      const trap = createTrapTab(first);

      cell.focus();
      const preventDefault = tab(trap);

      expect(preventDefault).toHaveBeenCalled();
      expect(doc.activeElement).toBe(first.querySelector('button'));
    });

    it('leaves Tab to the browser between two buttons in a grid that is not React Aria\'s', () => {
      const grid = doc.createElement('div');
      grid.setAttribute('role', 'grid');
      first.appendChild(grid);
      const a = addButton(grid);
      addButton(grid);
      const trap = createTrapTab(first);

      a.focus();
      const preventDefault = tab(trap);

      expect(preventDefault).not.toHaveBeenCalled();
      expect(doc.activeElement).toBe(a);
    });

    it('wraps Shift+Tab from the container itself', () => {
      first.tabIndex = -1;
      addButton(first);
      const last = addButton(first);
      const trap = createTrapTab(first);

      first.focus();
      tab(trap, true);

      expect(doc.activeElement).toBe(last);
    });
  });

  it('moves between containers in both directions', () => {
    const a = addButton(first);
    const b = addButton(second);
    const trap = createTrapTab(first, second);

    a.focus();
    tab(trap);
    expect(doc.activeElement).toBe(b);

    tab(trap, true);
    expect(doc.activeElement).toBe(a);
  });

  it('skips a container that has nothing tabbable', () => {
    const a = addButton(first);
    addButton(second, (el) => { el.setAttribute('disabled', ''); });
    const trap = createTrapTab(first, second);

    a.focus();
    tab(trap);

    expect(doc.activeElement).toBe(a);
  });

  it('does nothing when no element can take focus', () => {
    addButton(first, (el) => { el.style.visibility = 'hidden'; });
    const outside = addButton(doc.body);
    outside.focus();
    const trap = createTrapTab(first);

    const preventDefault = tab(trap);

    expect(preventDefault).not.toHaveBeenCalled();
    expect(doc.activeElement).toBe(outside);
  });
});

describe('useFocusTrap on the document', () => {
  const doc = assertDocument();

  const Trapped = ({ isEnabled }: { isEnabled: boolean }) => {
    const ref = React.useRef<HTMLElement | null>(null);
    utils.useFocusTrap(ref, { isEnabled, listenOnDocument: true });
    return <div ref={ref as React.RefObject<HTMLDivElement>}><button id='inside' /></div>;
  };

  it('pulls focus into the region when Tab is pressed outside it', () => {
    const container = doc.createElement('div');
    const outside = doc.createElement('button');
    doc.body.append(container, outside);
    outside.focus();

    act(() => {
      ReactDOM.render(<Trapped isEnabled={true} />, container);
    });
    act(() => {
      outside.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
    });

    expect(doc.activeElement).toBe(doc.getElementById('inside'));

    act(() => {
      ReactDOM.unmountComponentAtNode(container);
    });
  });

  it('does not listen while disabled', () => {
    const container = doc.createElement('div');
    const outside = doc.createElement('button');
    doc.body.append(container, outside);
    outside.focus();

    act(() => {
      ReactDOM.render(<Trapped isEnabled={false} />, container);
    });
    act(() => {
      outside.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
    });

    expect(doc.activeElement).toBe(outside);

    act(() => {
      ReactDOM.unmountComponentAtNode(container);
    });
  });
});

describe('a React Aria tree in a trap', () => {
  const doc = assertDocument();
  let container: HTMLElement;

  const TrappedTree = ({ before, after }: { before?: boolean; after?: boolean }) => {
    const ref = React.useRef<HTMLElement | null>(null);
    utils.useFocusTrap(ref, { listenOnDocument: true });

    return <div ref={ref as React.RefObject<HTMLDivElement>}>
      {before && <button id='before' />}
      <Tree aria-label='tree'>
        <TreeItem id='one' textValue='One'>
          <TreeItemContent><a href='#one' id='link-one'>One</a></TreeItemContent>
        </TreeItem>
        <TreeItem id='two' textValue='Two'>
          <TreeItemContent><a href='#two' id='link-two'>Two</a></TreeItemContent>
        </TreeItem>
      </Tree>
      {after && <button id='after' />}
    </div>;
  };

  const render = (props: React.ComponentProps<typeof TrappedTree>) => {
    act(() => { ReactDOM.render(<TrappedTree {...props} />, container); });
    const row = container.querySelector<HTMLElement>('[role="row"]') as HTMLElement;
    act(() => { row.focus(); });
    return row;
  };

  const pressTab = (target: HTMLElement, shiftKey = false) => {
    const event = new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true });
    act(() => { target.dispatchEvent(event); });
    return event;
  };

  // React Aria calls CSS.escape when it moves focus, and jsdom does not define it.
  beforeAll(() => {
    (global as any).CSS = { escape: (value: string) => value };
  });

  afterAll(() => {
    delete (global as any).CSS;
  });

  beforeEach(() => {
    container = doc.createElement('div');
    doc.body.appendChild(container);
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
  });

  it('wraps Tab from the tree to the first tab stop, and the tree does not move focus again', () => {
    const row = render({ before: true });

    const event = pressTab(row);

    expect(event.defaultPrevented).toBe(true);
    expect(doc.activeElement).toBe(doc.getElementById('before'));
  });

  it('wraps Shift+Tab from the tree to the last tab stop when the tree is first', () => {
    const row = render({ after: true });

    const event = pressTab(row, true);

    expect(event.defaultPrevented).toBe(true);
    expect(doc.activeElement).toBe(doc.getElementById('after'));
  });

  it('leaves Tab to the browser when a tab stop follows the tree', () => {
    const row = render({ before: true, after: true });

    const event = pressTab(row);

    expect(event.defaultPrevented).toBe(false);
  });

  it('leaves Shift+Tab to the browser when a tab stop precedes the tree', () => {
    const row = render({ before: true });

    const event = pressTab(row, true);

    expect(event.defaultPrevented).toBe(false);
  });
});
