import type { MediaQueryList, HTMLElement } from '@openstax/types/lib.dom';
import React from 'react';
import renderer from 'react-test-renderer';
import { resetModules, runHooks } from '../../test/utils';
import * as utils from '.';
import { assertDocument, assertWindow } from '../utils';

describe('useTimeout', () => {
  let Component: React.ComponentType;
  let callback: jest.Mock;
  beforeEach(() => {
    resetModules();
    jest.useFakeTimers();

    callback = jest.fn();

    Component = () => {
      const [delay, setDelay] = React.useState(1000);
      utils.useTimeout(delay, callback);

      return <button onClick={() => setDelay(2000)}></button>;
    };
  });

  it('resets after delay changes', () => {
    const { root } = renderer.create(<Component />);

    expect(callback).not.toHaveBeenCalled();

    const button = root.findByType('button');

    renderer.act(() => {
      button.props.onClick();
      jest.advanceTimersByTime(1000);
    });

    expect(callback).not.toHaveBeenCalled();

    renderer.act(() => {
      jest.advanceTimersByTime(1000);
    });

    expect(callback).toHaveBeenCalled();
  });
});

describe('useOnDOMEvent', () => {
  let addEventListener: jest.SpyInstance;
  let removeEventListener: jest.SpyInstance;
  const cb = () => undefined;
  beforeEach(() => {
    resetModules();
  });

  describe('on html element', () => {
    let ref: React.RefObject<HTMLElement>;
    let htmlElement: HTMLElement;

    beforeEach(() => {
      htmlElement = assertDocument().createElement('div');
      ref = {
        current: htmlElement,
      } as React.RefObject<HTMLElement>;

      addEventListener = jest.spyOn(ref.current!, 'addEventListener');
      removeEventListener = jest.spyOn(ref.current!, 'removeEventListener');
    });

    it('doesn\'t do anything without a target', () => {
      const cleanup = utils.onDOMEventHandler({ current: null }, true, 'click', cb)();
      expect(cleanup).not.toBeDefined();
    });

    it('registers event listenr', () => {
      utils.onDOMEventHandler(ref, true, 'click', cb)();
      expect(addEventListener).toHaveBeenCalledWith('click', cb);
    });

    it('removes event listener', () => {
      const cleanup = utils.onDOMEventHandler(ref, true, 'click', cb)();

      expect(cleanup).toBeDefined();
      cleanup!();
      expect(removeEventListener).toHaveBeenCalledWith('click', cb);
    });

    it('doesn\'t register event handler if is disabled', () => {
      const cleanup = utils.onDOMEventHandler(ref, false, 'click', cb)();

      expect(addEventListener).not.toHaveBeenCalled();
      expect(cleanup).toBeDefined();
    });
  });

  describe('on window', () => {
    let testWindow: Window;

    beforeEach(() => {
      testWindow = assertWindow();

      addEventListener = jest.spyOn(testWindow, 'addEventListener');
      removeEventListener = jest.spyOn(testWindow, 'removeEventListener');
    });

    it('follows the normal flow', () => {
      const cleanup = utils.onDOMEventHandler(testWindow, true, 'click', cb)();

      expect(cleanup).toBeDefined();
      expect(addEventListener).toHaveBeenCalledWith('click', cb);

      cleanup!();
      expect(removeEventListener).toBeDefined();
    });
  });
});

describe('onKeyHandler', () => {
  let ref: React.RefObject<HTMLElement>;
  let htmlElement: HTMLElement;
  let addEventListener: jest.SpyInstance;
  let removeEventListener: jest.SpyInstance;

  beforeEach(() => {
    htmlElement = assertDocument().createElement('div');
    ref = {
      current: htmlElement,
    } as React.RefObject<HTMLElement>;
    addEventListener = jest.spyOn(ref.current!, 'addEventListener');
    removeEventListener = jest.spyOn(ref.current!, 'removeEventListener');
  });

  it('registers event listener', () => {
    utils.onKeyHandler({ key: 'Escape' }, ref, true, () => null)();
    expect(addEventListener).toHaveBeenCalled();
  });

  it('doesn\'t register event listener when ref.current doesn\'t exist', () => {
    utils.onKeyHandler({ key: 'Escape' }, { current: null }, true, () => null)();
    expect(addEventListener).not.toHaveBeenCalled();
  });

  it('removes event listener', () => {
    const removeEvListener = utils.onKeyHandler({ key: 'Escape' }, ref, true, () => null)();
    expect(removeEvListener).toBeDefined();
    removeEvListener!();
    expect(removeEventListener).toHaveBeenCalled();
  });

  it('clicking Escape invokes callback', () => {
    const testWindow = assertWindow();
    const cb = jest.fn();
    utils.onKeyHandler({ key: 'Escape' }, ref, true, cb)();

    const keyboardEvent = new KeyboardEvent('keydown', {
      bubbles: true,
      cancelable: true,
      key: 'Escape',
      view: testWindow,
    });

    ref.current!.dispatchEvent(keyboardEvent);

    expect(cb).toHaveBeenCalled();
  });

  it('clicking other button doesn\'t invokes callback', () => {
    const testWindow = assertWindow();
    const cb = jest.fn();
    utils.onKeyHandler({ key: 'Escape' }, ref, true, cb)();

    const keyboardEvent = new KeyboardEvent('keydown', {
      bubbles: true,
      cancelable: true,
      key: 'Other key',
      view: testWindow,
    });

    ref.current!.dispatchEvent(keyboardEvent);

    expect(cb).not.toHaveBeenCalled();
  });
});

describe('useMatchMobileQuery', () => {
  let Component: () => JSX.Element;

  beforeEach(() => {
    Component = () => {
      const matchMobileQuery = utils.useMatchMobileQuery();
      return <React.Fragment>
        {matchMobileQuery ? <div data-test-id='mobile-resolution' /> : <div data-test-id='desktop-resolution' />}
      </React.Fragment>;
    };
  });

  it('returns false when matchMedia is unavailable', () => {
    // Test the behavior when matchMedia is unavailable (SSR or old browsers)
    // By making window.matchMedia undefined, we test the null branch in the useMemo
    // which simulates SSR environment where matchMedia doesn't exist
    const originalMatchMedia = window?.matchMedia;
    delete (window as any).matchMedia;
    let component: renderer.ReactTestRenderer | undefined;

    try {
      component = renderer.create(<Component />);

      // When matchMedia returns null, useMatchMobileQuery should return false (desktop)
      expect(component.root.findByProps({ 'data-test-id': 'desktop-resolution' })).toBeTruthy();
      expect(() => component?.root.findByProps({ 'data-test-id': 'mobile-resolution' })).toThrow();
    } finally {
      // Restore original matchMedia
      (window as any).matchMedia = originalMatchMedia;
      if (component) {
        component.unmount();
      }
    }
  });

  it('adds and removes listeners', () => {
    const mock = {
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    } as any as MediaQueryList;

    jest.spyOn(assertWindow(), 'matchMedia')
      .mockImplementation(() => mock);

    const component = renderer.create(<Component />);

    runHooks(renderer);

    expect(mock.addEventListener).toHaveBeenCalled();

    component.unmount();

    expect(mock.removeEventListener).toHaveBeenCalled();
  });

  it('adds and removes deprecated listeners on older browsers', () => {
    const mock = {
      addListener: jest.fn(),
      removeListener: jest.fn(),
    } as any as MediaQueryList;

    jest.spyOn(assertWindow(), 'matchMedia')
      .mockImplementation(() => mock);

    const component = renderer.create(<Component />);

    runHooks(renderer);

    expect(mock.addListener).toHaveBeenCalled();

    component.unmount();

    expect(mock.removeListener).toHaveBeenCalled();
  });

  it('updates on listener calls', () => {
    const mock = {
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    } as any as MediaQueryList;

    jest.spyOn(assertWindow(), 'matchMedia')
      .mockImplementation(() => mock);

    const component = renderer.create(<Component />);

    runHooks(renderer);

    renderer.act(() => {
      (mock.addEventListener as any as jest.SpyInstance).mock.calls[0][1]({ matches: true });
    });

    expect(() => component.root.findByProps({ 'data-test-id': 'mobile-resolution' })).not.toThrow();
    expect(() => component.root.findByProps({ 'data-test-id': 'desktop-resolution' })).toThrow();

    renderer.act(() => {
      (mock.addEventListener as any as jest.SpyInstance).mock.calls[0][1]({ matches: false });
    });

    expect(() => component.root.findByProps({ 'data-test-id': 'mobile-resolution' })).toThrow();
    expect(() => component.root.findByProps({ 'data-test-id': 'desktop-resolution' })).not.toThrow();
  });
});

describe('useOnScrollTopOffset', () => {
  let Component: () => JSX.Element;

  beforeEach(() => {
    Component = () => {
      const scrollTopOffset = utils.useOnScrollTopOffset();

      if (scrollTopOffset > 100) {
        return <div data-test-id='more-than-100' />;
      }

      return <div data-test-id='less-than-100' />;
    };
  });

  it('adds and removes listeners', () => {
    const spyAddListener = jest.spyOn(assertDocument(), 'addEventListener');
    const spyRemoveListener = jest.spyOn(assertDocument(), 'removeEventListener');

    const component = renderer.create(<Component />);

    runHooks(renderer);

    expect(spyAddListener).toHaveBeenCalled();

    component.unmount();

    expect(spyRemoveListener).toHaveBeenCalled();

    spyAddListener.mockClear();
    spyRemoveListener.mockClear();
  });

  it('updates on listener calls', () => {
    const document = assertDocument();
    const spyAddListener = jest.spyOn(document, 'addEventListener');

    const component = renderer.create(<Component />);

    runHooks(renderer);

    Object.defineProperty(document, 'scrollingElement', {
      value: null,
      writable: true,
    });

    renderer.act(() => {
      (spyAddListener as any as jest.SpyInstance).mock.calls[0][1]();
    });

    expect(() => component.root.findByProps({ 'data-test-id': 'more-than-100' })).toThrow();
    expect(() => component.root.findByProps({ 'data-test-id': 'less-than-100' })).not.toThrow();

    Object.defineProperty(document, 'scrollingElement', {
      value: { scrollTop: 101 },
      writable: true,
    });

    renderer.act(() => {
      (spyAddListener as any as jest.SpyInstance).mock.calls[0][1]();
    });

    expect(() => component.root.findByProps({ 'data-test-id': 'more-than-100' })).not.toThrow();
    expect(() => component.root.findByProps({ 'data-test-id': 'less-than-100' })).toThrow();

    Object.defineProperty(document, 'scrollingElement', {
      value: { scrollTop: 99 },
      writable: true,
    });

    renderer.act(() => {
      (spyAddListener as any as jest.SpyInstance).mock.calls[0][1]();
    });

    expect(() => component.root.findByProps({ 'data-test-id': 'more-than-100' })).toThrow();
    expect(() => component.root.findByProps({ 'data-test-id': 'less-than-100' })).not.toThrow();

    spyAddListener.mockClear();
  });
});

describe('keyboardEventMatchesCombination', () => {
  it('return false if event and options differs', () => {
    expect(utils.keyboardEventMatchesCombination(
      { key: 'a', ctrlKey: true, altKey: true, shiftKey: true },
      { key: 'a', ctrlKey: true, altKey: true, shiftKey: false } as any
    )).toEqual(false);

    expect(utils.keyboardEventMatchesCombination(
      { key: 'a', ctrlKey: true, altKey: true },
      { key: 'a', ctrlKey: true, altKey: false } as any
    )).toEqual(false);

    expect(utils.keyboardEventMatchesCombination(
      { key: 'a', ctrlKey: true },
      { key: 'a', ctrlKey: false } as any
    )).toEqual(false);

    expect(utils.keyboardEventMatchesCombination(
      { key: 'a', ctrlKey: undefined },
      { key: 'a', ctrlKey: true } as any
    )).toEqual(false);

    expect(utils.keyboardEventMatchesCombination(
      { key: 'a' },
      { key: 'b' } as any
    )).toEqual(false);
  });

  it('return true if all of the options are of the same values in the event', () => {
    expect(utils.keyboardEventMatchesCombination(
      { key: 'a', ctrlKey: true, altKey: true, shiftKey: true },
      { key: 'A', ctrlKey: true, altKey: true, shiftKey: true } as any
    )).toEqual(true);

    // Returns true because altKey is not specified in the options
    expect(utils.keyboardEventMatchesCombination(
      { key: 'a', ctrlKey: true },
      { key: 'a', ctrlKey: true, altKey: false } as any
    )).toEqual(true);
  });
});
