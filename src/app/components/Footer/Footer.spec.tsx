import React from 'react';
import renderer from 'react-test-renderer';
import Footer, { ContactDialog, useContactDialog, getSafeRelAttribute } from '.';
import TestContainer from '../../../test/TestContainer';
import createTestStore from '../../../test/createTestStore';
import { AppState, Store } from '../../types';
import { assertWindow } from '../../utils';
import * as focusManager from '../../content/utils/focusManager';

jest.mock('../../content/utils/focusManager');

describe('getSafeRelAttribute', () => {
  it('returns empty string when both target and rel are undefined', () => {
    expect(getSafeRelAttribute(undefined, undefined)).toBe('');
  });

  it('returns rel as-is when target is not _blank', () => {
    expect(getSafeRelAttribute('_self', 'external')).toBe('external');
    expect(getSafeRelAttribute('_parent', 'nofollow')).toBe('nofollow');
  });

  it('adds noopener and noreferrer for target="_blank" with no rel', () => {
    const result = getSafeRelAttribute('_blank', undefined);
    const tokens = result.split(/\s+/).sort();
    expect(tokens).toEqual(['noopener', 'noreferrer']);
  });

  it('adds noopener and noreferrer for target="_blank" with empty rel', () => {
    const result = getSafeRelAttribute('_blank', '');
    const tokens = result.split(/\s+/).sort();
    expect(tokens).toEqual(['noopener', 'noreferrer']);
  });

  it('preserves existing rel tokens and adds noopener/noreferrer for target="_blank"', () => {
    const result = getSafeRelAttribute('_blank', 'external nofollow');
    const tokens = result.split(/\s+/).sort();
    expect(tokens).toEqual(['external', 'nofollow', 'noopener', 'noreferrer']);
  });

  it('does not duplicate noopener/noreferrer if already present', () => {
    const result = getSafeRelAttribute('_blank', 'noopener noreferrer external');
    const tokens = result.split(/\s+/).sort();
    expect(tokens).toEqual(['external', 'noopener', 'noreferrer']);
  });

  it('handles whitespace in rel attribute correctly', () => {
    const result = getSafeRelAttribute('_blank', '  external   nofollow  ');
    const tokens = result.split(/\s+/).sort();
    expect(tokens).toEqual(['external', 'nofollow', 'noopener', 'noreferrer']);
  });

  it('ensures both noopener and noreferrer even when caller passes custom rel', () => {
    const result = getSafeRelAttribute('_blank', 'external');
    expect(result).toContain('noopener');
    expect(result).toContain('noreferrer');
    expect(result).toContain('external');
  });
});

describe('Footer', () => {
  it('uses normal footer', () => {
    const state = {} as unknown as AppState;
    const store = createTestStore(state);
    const component = renderer.create(<TestContainer store={store}>
      <Footer />
    </TestContainer>);
    expect(() => component.root.findByProps({ 'data-testid': 'portal-footer' })).toThrow();
  });

  it('adds the page\'s help links, and no others', () => {
    const component = renderer.create(<TestContainer>
      <Footer helpLinks={[<a key='extra' href='/extra'>extra</a>]} />
    </TestContainer>);
    expect(component.root.findByProps({ href: '/extra' })).toBeDefined();
    expect(component.root.findAllByProps({ 'data-testid': 'shortcut-link' })).toHaveLength(0);
  });

  it('uses portal footer', () => {
    const portalName = 'portalName';
    const params = { portalName };
    const state = {
      navigation: {
        match: { params },
      },
    } as unknown as AppState;
    const store = createTestStore(state);
    const component = renderer.create(<TestContainer store={store}>
      <Footer />
    </TestContainer>);
    expect(() => component.root.findByProps({ 'data-testid': 'portal-footer' })).not.toThrow();
  });

  it('calls captureOpeningElement when "Contact Us" is clicked in portal footer', () => {
    const portalName = 'portalName';
    const params = { portalName };
    const state = {
      navigation: {
        match: { params },
      },
    } as unknown as AppState;
    const store = createTestStore(state);
    const component = renderer.create(<TestContainer store={store}>
      <Footer />
    </TestContainer>);

    // Find portal footer Contact Us button by data-testid
    const contactUsButton = component.root.findByProps({ 'data-testid': 'portal-footer-contact-button' });

    renderer.act(() => {
      contactUsButton.props.onClick();
    });

    expect(focusManager.captureOpeningElement).toHaveBeenCalledWith('contactdialog');
  });

});

describe('useContactDialog', () => {
  const windowBack = assertWindow();
  let store: Store;
  let addEventListener: jest.SpyInstance;

  beforeEach(() => {
    jest.restoreAllMocks();
    store = createTestStore();

    addEventListener = jest.spyOn(windowBack, 'addEventListener');
  });

  const ShowContactDialog = (props: Pick<Parameters<typeof ContactDialog>[0], 'contactFormParams'>) => {
    const { isOpen, close, open } = useContactDialog();

    return (
      <>
        <button onClick={open}>
          Contact Us
        </button>
        <ContactDialog {...props} isOpen={isOpen} close={close} />
      </>
    );
  };

  const testComponent = (storeOverride: Store, props?: Parameters<typeof ShowContactDialog>[0]) => {
    const component = renderer.create(
      <TestContainer store={storeOverride}>
        <ShowContactDialog {...props} />
      </TestContainer>
    );

    const controller = {
      get iframe() {
        return component.root.findByType('iframe');
      },
      get button() {
        return component.root.findByType('button');
      },
      get window() {
        return assertWindow();
      },
    };

    return { component, controller };
  };

  it('supports form params', () => {
    const contactFormParams = [{ key: 'userId', value: 'test' }];

    const { controller, component } = testComponent(store, { contactFormParams });

    renderer.act(() => {
      controller.button.props.onClick();
    });
    expect(controller.iframe.props.src.endsWith('body=userId%3Dtest')).toBe(true);
    component.unmount();
  });

  it('opens and closes', () => {
    const { controller, component } = testComponent(store);
    expect(() => controller.iframe).toThrow();
    renderer.act(() => {
      controller.button.props.onClick();
    });

    const messageHandlers = addEventListener.mock.calls.filter(([event]) => (
      event === 'message'
    ));

    renderer.act(() => {
      messageHandlers.forEach(([, handler]) => {
        // Should do nothing
        handler({
          data: 'Some Other Message',
          origin: controller.window.location.origin,
        });
      });
    });

    // Should still be open
    expect(() => controller.iframe).not.toThrow();

    renderer.act(() => {
      messageHandlers.forEach(([, handler]) => {
        // Should close the dialog
        handler({
          data: 'CONTACT_FORM_SUBMITTED',
          origin: controller.window.location.origin,
        });
      });
    });

    // Should be closed
    expect(() => controller.iframe).toThrow();
    component.unmount();
  });
});
