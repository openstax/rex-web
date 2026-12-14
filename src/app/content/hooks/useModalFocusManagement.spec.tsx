import { HTMLElement } from '@openstax/types/lib.dom';
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { assertDocument } from '../../utils';
import { captureOpeningElement, getOpeningElement } from '../utils/focusManager';
import { useModalFocusManagement } from './useModalFocusManagement';

function Modal({ isOpen }: { isOpen?: boolean }) {
  const { closeButtonRef } = useModalFocusManagement({ modalId: 'hook-test', isOpen });

  return isOpen === false ? null : <button ref={closeButtonRef} data-testid='close'>close</button>;
}

describe('useModalFocusManagement', () => {
  let container: HTMLElement;
  let opener: HTMLElement;

  beforeEach(() => {
    container = assertDocument().createElement('div');
    opener = assertDocument().createElement('button');
    assertDocument().body.append(container, opener);
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
    opener.remove();
  });

  const render = (isOpen?: boolean) => act(() => { ReactDOM.render(<Modal isOpen={isOpen} />, container); });
  const captureOpener = () => { opener.focus(); captureOpeningElement('hook-test'); };

  it('focuses the close button, then the opener when a modal that only mounts when open unmounts', () => {
    captureOpener();

    render();
    expect(assertDocument().activeElement).toBe(container.querySelector('button'));

    act(() => { ReactDOM.unmountComponentAtNode(container); });
    expect(assertDocument().activeElement).toBe(opener);
    expect(getOpeningElement('hook-test')).toBeNull();
  });

  it('returns focus to the opener when a modal that stays mounted closes', () => {
    render(false);
    captureOpener();

    render(true);
    expect(assertDocument().activeElement).toBe(container.querySelector('button'));

    render(false);
    expect(assertDocument().activeElement).toBe(opener);
  });

  it('returns focus to the opener when a modal that stays mounted unmounts while open', () => {
    render(false);
    captureOpener();

    render(true);
    expect(assertDocument().activeElement).toBe(container.querySelector('button'));

    act(() => { ReactDOM.unmountComponentAtNode(container); });

    expect(assertDocument().activeElement).toBe(opener);
    expect(getOpeningElement('hook-test')).toBeNull();
  });

  it('leaves focus alone when nothing recorded an opener', () => {
    render(true);
    const closeButton = container.querySelector('button');

    act(() => { ReactDOM.unmountComponentAtNode(container); });

    expect(assertDocument().activeElement).not.toBe(closeButton);
    expect(assertDocument().activeElement).toBe(assertDocument().body);
  });
});
