import { HTMLElement } from '@openstax/types/lib.dom';
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import createTestStore from '../../../test/createTestStore';
import { dispatchKeyDownEvent } from '../../../test/reactutils';
import TestContainer from '../../../test/TestContainer';
import { captureOpeningElement } from '../../content/utils/focusManager';
import { onEscCallbacks } from '../../reactUtils';
import { assertDocument } from '../../utils';
import OnEsc from '../OnEsc';
import { ContactDialog } from './ContactDialog';

describe('ContactDialog keyboard behavior', () => {
  let container: HTMLElement;
  let opener: HTMLElement;
  let close: jest.Mock;

  beforeEach(() => {
    container = assertDocument().createElement('div');
    opener = assertDocument().createElement('button');
    assertDocument().body.append(opener, container);
    close = jest.fn();
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
    opener.remove();
    onEscCallbacks.length = 0;
  });

  const render = (isOpen: boolean) => act(() => {
    ReactDOM.render(
      <TestContainer store={createTestStore()}>
        <OnEsc />
        <ContactDialog isOpen={isOpen} close={close} />
      </TestContainer>,
      container
    );
  });

  const closeButton = () => assertDocument().querySelector('button.modal-close-icon') as HTMLElement;
  const iframe = () => assertDocument().querySelector('iframe') as HTMLElement;
  const pressTab = (shiftKey: boolean) => {
    const event = new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true });
    act(() => { assertDocument().activeElement?.dispatchEvent(event); });
    return event;
  };

  it('renders nothing while closed', () => {
    render(false);

    expect(iframe()).toBeNull();
    expect(onEscCallbacks.length).toBe(0);
  });

  it('is a modal dialog named by its heading', () => {
    render(true);

    const dialog = assertDocument().querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(assertDocument().getElementById(dialog.getAttribute('aria-labelledby')!)!.tagName).toBe('H1');
  });

  it('focuses the close button when it opens', () => {
    render(true);

    expect(assertDocument().activeElement).toBe(closeButton());
  });

  it('closes on Escape, and stops listening once it is closed', () => {
    render(true);

    act(() => { dispatchKeyDownEvent({ key: 'Escape' }); });
    expect(close).toHaveBeenCalledTimes(1);

    render(false);
    expect(onEscCallbacks.length).toBe(0);
  });

  it('returns focus to the element that opened it when it closes', () => {
    opener.focus();
    captureOpeningElement('contactdialog');

    render(true);
    render(false);

    expect(assertDocument().activeElement).toBe(opener);
  });

  it('lets Tab go from the close button to the form, and Shift+Tab back round to it', () => {
    render(true);

    expect(pressTab(false).defaultPrevented).toBe(false);

    closeButton().focus();
    expect(pressTab(true).defaultPrevented).toBe(true);
    expect(assertDocument().activeElement).toBe(iframe());

    expect(pressTab(false).defaultPrevented).toBe(true);
    expect(assertDocument().activeElement).toBe(closeButton());
  });
});
