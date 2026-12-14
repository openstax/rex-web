import { HTMLElement } from '@openstax/types/lib.dom';
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import createTestStore from '../../../test/createTestStore';
import { dispatchKeyDownEvent } from '../../../test/reactutils';
import TestContainer from '../../../test/TestContainer';
import OnEsc from '../../components/OnEsc';
import { onEscCallbacks } from '../../reactUtils';
import { assertDocument } from '../../utils';
import { captureOpeningElement } from '../utils/focusManager';
import PopupDialog from './PopupDialog';

describe('PopupDialog', () => {
  let container: HTMLElement;
  let onClose: jest.Mock;

  beforeEach(() => {
    container = assertDocument().createElement('div');
    assertDocument().body.appendChild(container);
    onClose = jest.fn();
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
    onEscCallbacks.length = 0;
  });

  type DialogProps = React.ComponentProps<typeof PopupDialog>;

  const render = (
    props: Partial<DialogProps> = {},
    body: DialogProps['children'] = <p data-testid='body'>body</p>
  ) => {
    act(() => {
      ReactDOM.render(
        <TestContainer store={createTestStore()}>
          <OnEsc />
          <PopupDialog
            modalId='test-popup'
            heading='i18n:a11y:keyboard-shortcuts:heading'
            closeLabel='i18n:a11y:keyboard-shortcuts:close'
            closeAnalyticsLabel='Close the test popup'
            closeTestId='close-test-popup'
            testId='test-popup-wrapper'
            zIndex={10}
            onClose={onClose}
            {...props}
          >
            {body}
          </PopupDialog>
        </TestContainer>,
        container
      );
    });
  };

  const byTestId = (id: string) => assertDocument().querySelector(`[data-testid="${id}"]`) as HTMLElement;

  it('is a modal dialog named by its heading', () => {
    render();

    const dialog = assertDocument().querySelector('[role="dialog"]') as HTMLElement;
    const heading = assertDocument().getElementById('modal-title') as HTMLElement;

    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-labelledby')).toBe('modal-title');
    expect(heading.tagName).toBe('H1');
    expect(heading.textContent).toBeTruthy();
    expect(dialog.contains(byTestId('body'))).toBe(true);
  });

  it('puts the close button before the heading in the DOM', () => {
    render();

    const closeButton = byTestId('close-test-popup');
    const heading = assertDocument().getElementById('modal-title') as HTMLElement;

    // eslint-disable-next-line no-bitwise
    expect(closeButton.compareDocumentPosition(heading) & closeButton.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('labels the close button and passes the analytics label and class name on', () => {
    render({ className: 'extra-class' });

    expect(byTestId('close-test-popup').getAttribute('aria-label')).toBeTruthy();
    expect(byTestId('close-test-popup').getAttribute('data-analytics-label')).toBe('Close the test popup');
    expect(byTestId('test-popup-wrapper').classList.contains('extra-class')).toBe(true);
  });

  it('reports the close button, Escape and the overlay as ways to close', () => {
    render();

    act(() => { byTestId('close-test-popup').click(); });
    expect(onClose).toHaveBeenLastCalledWith('button');

    act(() => { dispatchKeyDownEvent({ key: 'Escape' }); });
    expect(onClose).toHaveBeenLastCalledWith('esc');

    act(() => { (assertDocument().querySelector('.scroll-lock-overlay') as HTMLElement).click(); });
    expect(onClose).toHaveBeenLastCalledWith('overlay');
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('stops listening for Escape when it unmounts', () => {
    render();
    expect(onEscCallbacks.length).toBe(1);

    act(() => { ReactDOM.unmountComponentAtNode(container); });

    expect(onEscCallbacks.length).toBe(0);
  });

  it('focuses the close button when it opens', () => {
    render();

    expect(assertDocument().activeElement).toBe(byTestId('close-test-popup'));
  });

  it('can focus the panel instead of the close button', () => {
    render({ initialFocus: 'panel' });

    expect(assertDocument().activeElement).toBe(byTestId('test-popup-wrapper'));
  });

  it('returns focus to the element that opened it', () => {
    const opener = assertDocument().createElement('button');
    assertDocument().body.appendChild(opener);
    opener.focus();
    captureOpeningElement('test-popup');

    render();
    expect(assertDocument().activeElement).toBe(byTestId('close-test-popup'));

    act(() => { ReactDOM.unmountComponentAtNode(container); });

    expect(assertDocument().activeElement).toBe(opener);
    opener.remove();
  });

  it('gives a body function the panel element', () => {
    let dialogRef: React.RefObject<HTMLElement> | undefined;

    render({}, (popUpRef) => {
      dialogRef = popUpRef;
      return <p data-testid='body'>body</p>;
    });

    expect(byTestId('body')).not.toBeNull();
    expect(dialogRef?.current).toBe(byTestId('test-popup-wrapper'));
  });
});
