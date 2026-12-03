import { HTMLElement } from '@openstax/types/lib.dom';
import React from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { useSelector } from 'react-redux';
import { useOnEsc, useTrapTabNavigation } from '../../reactUtils';
import { useModalFocusManagement } from '../hooks/useModalFocusManagement';
import { bookTheme as bookThemeSelector } from '../selectors';
import { CloseIcon, CloseIconWrapper, Header } from '../styles/PopupStyles';
import Modal from './Modal';

export type PopupCloseMethod = 'button' | 'esc' | 'overlay';

interface PopupDialogProps {
  /** Names the element that opened the popup, so focus can return to it (see `captureOpeningElement`). */
  modalId: string;
  /** Message ids for the heading and the close button's label. */
  heading: string;
  closeLabel: string;
  closeAnalyticsLabel: string;
  closeTestId: string;
  testId: string;
  zIndex: number;
  className?: string;
  /** What has focus when the popup opens. */
  initialFocus?: 'closeButton' | 'dialog';
  /** Called when the user closes the popup. The caller decides whether it really closes. */
  onClose: (method: PopupCloseMethod) => void;
  /** The body. A function receives the dialog element, for children that scroll it. */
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
  const popUpRef = React.useRef<HTMLElement>(null);
  const { closeButtonRef } = useModalFocusManagement({ modalId });

  const closeOnEsc = React.useCallback(() => onClose('esc'), [onClose]);
  useOnEsc(true, closeOnEsc);
  useTrapTabNavigation(popUpRef);

  React.useEffect(() => {
    if (initialFocus === 'dialog') {
      popUpRef.current?.focus();
    }
  }, [initialFocus]);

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
        ref={initialFocus === 'closeButton' ? closeButtonRef : undefined}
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
