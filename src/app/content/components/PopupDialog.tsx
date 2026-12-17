import { HTMLElement } from '@openstax/types/lib.dom';
import React from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { useSelector } from 'react-redux';
import { useModalBehavior } from '../hooks/useModalBehavior';
import { bookTheme as bookThemeSelector } from '../selectors';
import { CloseIcon, CloseIconWrapper, Header } from '../styles/PopupStyles';
import Modal from './Modal';

export type PopupCloseMethod = 'button' | 'esc' | 'overlay';

interface PopupDialogProps {
  /** Names the element that opened the popup, so focus can return to it (see `captureOpeningElement`). */
  modalId: string;
  /** Message id of the heading. The heading is the dialog's accessible name. */
  heading: string;
  /** Message id of the close button's accessible label. */
  closeLabel: string;
  /** Analytics label sent when the close button is clicked. */
  closeAnalyticsLabel: string;
  /** Test id of the close button. */
  closeTestId: string;
  /** Test id of the panel. */
  testId: string;
  /** Stacking order of the overlay behind the popup. The panel's own z-index is set by its styles. */
  zIndex: number;
  /** Extra class for the panel. */
  className?: string;
  /** What has focus when the popup opens: the close button, or the panel that holds the content. */
  initialFocus?: 'closeButton' | 'panel';
  /** Called when the user closes the popup. The caller decides whether it really closes. */
  onClose: (method: PopupCloseMethod) => void;
  /** The body. A function receives the panel element, for children that scroll it. */
  children: React.ReactNode | ((popUpRef: React.RefObject<HTMLElement>) => React.ReactNode);
}

/**
 * The shell shared by the My Highlights, Study Guides, Practice Questions and Keyboard Shortcuts
 * popups: a modal dialog with a themed header, Esc to close, a Tab trap, scroll lock and focus
 * handling. Mount it only while the popup is open.
 *
 * The close button comes before the heading in the DOM, so that it is first in the reading and
 * tab order (WCAG 1.3.2). The header CSS uses `order` to show the heading on the left.
 */
export default function PopupDialog({
  modalId,
  heading,
  closeLabel,
  closeAnalyticsLabel,
  closeTestId,
  testId,
  zIndex,
  className,
  initialFocus = 'closeButton',
  onClose,
  children,
}: PopupDialogProps) {
  const intl = useIntl();
  const bookTheme = useSelector(bookThemeSelector);
  const closeOnEsc = React.useCallback(() => onClose('esc'), [onClose]);
  const { modalRef: popUpRef, closeButtonRef } = useModalBehavior({ modalId, onEsc: closeOnEsc, initialFocus });

  return <Modal
    ref={popUpRef}
    tabIndex={-1}
    className={className}
    data-testid={testId}
    scrollLockProps={{
      mediumScreensOnly: false,
      onClick: () => onClose('overlay'),
      overlay: true,
      zIndex,
    }}
  >
    <Header colorSchema={bookTheme}>
      <CloseIconWrapper
        ref={closeButtonRef}
        data-testid={closeTestId}
        aria-label={intl.formatMessage({ id: closeLabel })}
        data-analytics-label={closeAnalyticsLabel}
        onClick={() => onClose('button')}
      >
        <CloseIcon colorSchema={bookTheme} />
      </CloseIconWrapper>
      <h1 id='modal-title'>
        <FormattedMessage id={heading} />
      </h1>
    </Header>
    {typeof children === 'function' ? children(popUpRef) : children}
  </Modal>;
}
