import type { HTMLElement } from '@openstax/types/lib.dom';
import React from 'react';
import renderer from 'react-test-renderer';
import { assertDocument, assertWindow } from '../utils';
import * as utils from './useFocusWithin';

describe('onFocusInOrOutHandler focusout', () => {
  let ref: React.RefObject<HTMLElement>;
  let htmlElement: HTMLElement;
  let childElement: HTMLElement;
  let siblingElement: HTMLElement;
  let addEventListener: jest.SpyInstance;
  let removeEventListener: jest.SpyInstance;

  beforeEach(() => {
    htmlElement = assertDocument().createElement('div');
    childElement = assertDocument().createElement('div');
    htmlElement.appendChild(childElement);
    siblingElement = assertDocument().createElement('div');
    ref = {
      current: htmlElement,
    } as React.RefObject<HTMLElement>;
    addEventListener = jest.spyOn(ref.current!, 'addEventListener');
    removeEventListener = jest.spyOn(ref.current!, 'removeEventListener');
  });

  it('registers event listener', () => {
    utils.onFocusInOrOutHandler(ref, true, () => null, 'focusout')();
    expect(addEventListener).toHaveBeenCalled();
  });

  it('doesn\'t register event listener when ref.current doesn\'t exist', () => {
    utils.onFocusInOrOutHandler({ current: null }, true, () => null, 'focusout')();
    expect(addEventListener).not.toHaveBeenCalled();
  });

  it('doesn\'t register event listener when os disabled', () => {
    utils.onFocusInOrOutHandler({ current: null }, false, () => null, 'focusout')();
    expect(addEventListener).not.toHaveBeenCalled();
  });

  it('removes event listener', () => {
    const removeEvListener = utils.onFocusInOrOutHandler(ref, true, () => null, 'focusout')();
    expect(removeEvListener).toBeDefined();
    removeEvListener!();
    expect(removeEventListener).toHaveBeenCalled();
  });

  it('moving focusout event trigger callback', () => {
    const testWindow = assertWindow();
    const cb = jest.fn();
    utils.onFocusInOrOutHandler(ref, true, cb, 'focusout')();

    const focusOutEvent = testWindow.document.createEvent('FocusEvent');
    Object.defineProperty(focusOutEvent, 'relatedTarget', {
      value: siblingElement,
      writable: false,
    });
    focusOutEvent.initEvent('focusout', true, false);

    ref.current!.dispatchEvent(focusOutEvent);

    expect(cb).toHaveBeenCalled();
  });

  it('noops when clicking on child item', () => {
    const testWindow = assertWindow();
    const cb = jest.fn();
    utils.onFocusInOrOutHandler(ref, true, cb, 'focusout')();

    const focusOutEvent = testWindow.document.createEvent('FocusEvent');
    Object.defineProperty(focusOutEvent, 'relatedTarget', {
      value: childElement,
      writable: false,
    });
    focusOutEvent.initEvent('focusout', true, false);

    childElement.dispatchEvent(focusOutEvent);

    expect(cb).not.toHaveBeenCalled();
  });
  it('noops when relatedTarget is null', () => {
    const testWindow = assertWindow();
    const cb = jest.fn();
    utils.onFocusInOrOutHandler(ref, true, cb, 'focusout')();

    const focusOutEvent = testWindow.document.createEvent('FocusEvent');
    // no relatedTarget
    focusOutEvent.initEvent('focusout', true, false);

    childElement.dispatchEvent(focusOutEvent);

    expect(cb).not.toHaveBeenCalled();
  });
});

describe('onFocusInOrOutHandler focusin', () => {
  let ref: React.RefObject<HTMLElement>;
  let htmlElement: HTMLElement;
  let childElement: HTMLElement;
  let siblingElement: HTMLElement;

  beforeEach(() => {
    htmlElement = assertDocument().createElement('div');
    childElement = assertDocument().createElement('div');
    htmlElement.appendChild(childElement);
    siblingElement = assertDocument().createElement('div');
    ref = {
      current: htmlElement,
    } as React.RefObject<HTMLElement>;
  });

  it('clicking on child element triggers callback', () => {
    const testWindow = assertWindow();
    const cb = jest.fn();
    utils.onFocusInOrOutHandler(ref, true, cb, 'focusin')();

    const focusinEvent = testWindow.document.createEvent('FocusEvent');
    Object.defineProperty(focusinEvent, 'target', {
      value: childElement,
      writable: false,
    });
    focusinEvent.initEvent('focusin', true, false);

    ref.current!.dispatchEvent(focusinEvent);

    expect(cb).toHaveBeenCalled();
  });

  it('noops when clicking on sibling item', () => {
    const testWindow = assertWindow();
    const cb = jest.fn();
    utils.onFocusInOrOutHandler(ref, true, cb, 'focusin')();

    const focusinEvent = testWindow.document.createEvent('FocusEvent');
    Object.defineProperty(focusinEvent, 'target', {
      value: siblingElement,
      writable: false,
    });
    focusinEvent.initEvent('focusin', true, false);

    siblingElement.dispatchEvent(focusinEvent);

    expect(cb).not.toHaveBeenCalled();
  });
});

describe('useFocusLost', () => {
  it('registers focusout event listener', () => {
    const htmlElement = assertDocument().createElement('div');
    const callback = jest.fn();
    const ref = React.createRef<HTMLElement>();

    const addEventListenerSpy = jest.spyOn(htmlElement, 'addEventListener');

    const Component = () => {
      React.useEffect(() => {
        // Manually set the ref to the element for testing
        (ref as any).current = htmlElement;
      }, []);
      utils.useFocusLost(ref, true, callback);
      return <div />;
    };

    renderer.act(() => {
      renderer.create(<Component />);
    });

    expect(addEventListenerSpy).toHaveBeenCalledWith('focusout', expect.any(Function));

    addEventListenerSpy.mockRestore();
  });

  it('does not register listener when disabled', () => {
    const htmlElement = assertDocument().createElement('div');
    const callback = jest.fn();
    const ref = React.createRef<HTMLElement>();

    const addEventListenerSpy = jest.spyOn(htmlElement, 'addEventListener');

    const Component = () => {
      React.useEffect(() => {
        (ref as any).current = htmlElement;
      }, []);
      utils.useFocusLost(ref, false, callback);
      return <div />;
    };

    renderer.act(() => {
      renderer.create(<Component />);
    });

    expect(addEventListenerSpy).not.toHaveBeenCalled();

    addEventListenerSpy.mockRestore();
  });
});

describe('useFocusIn', () => {
  it('registers focusin event listener', () => {
    const htmlElement = assertDocument().createElement('div');
    const callback = jest.fn();
    const ref = React.createRef<HTMLElement>();

    const addEventListenerSpy = jest.spyOn(htmlElement, 'addEventListener');

    const Component = () => {
      React.useEffect(() => {
        // Manually set the ref to the element for testing
        (ref as any).current = htmlElement;
      }, []);
      utils.useFocusIn(ref, true, callback);
      return <div />;
    };

    renderer.act(() => {
      renderer.create(<Component />);
    });

    expect(addEventListenerSpy).toHaveBeenCalledWith('focusin', expect.any(Function));

    addEventListenerSpy.mockRestore();
  });
  it('does not register listener when disabled', () => {
    const htmlElement = assertDocument().createElement('div');
    const callback = jest.fn();
    const ref = React.createRef<HTMLElement>();

    const addEventListenerSpy = jest.spyOn(htmlElement, 'addEventListener');

    const Component = () => {
      React.useEffect(() => {
        (ref as any).current = htmlElement;
      }, []);
      utils.useFocusIn(ref, false, callback);
      return <div />;
    };

    renderer.act(() => {
      renderer.create(<Component />);
    });

    expect(addEventListenerSpy).not.toHaveBeenCalled();

    addEventListenerSpy.mockRestore();
  });
});
