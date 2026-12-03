import React from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import * as Styled from './Modal';

interface PropTypes {
  onModalClose?: () => void;
  heading: string;
  className?: string;
  closeButtonRef?: React.Ref<HTMLButtonElement>;
  /** Makes the modal a dialog named by its heading. Give it a value that is unique on the page. */
  headingId?: string;
}

const Modal = React.forwardRef<HTMLDivElement, React.PropsWithChildren<PropTypes>>(function Modal({
  className,
  heading,
  onModalClose,
  closeButtonRef,
  headingId,
  children,
}, ref) {
  const intl = useIntl();
  return (
    <Styled.ModalWrapper
      ref={ref}
      className={className}
      {...(headingId ? { 'role': 'dialog', 'aria-modal': true, 'aria-labelledby': headingId } : {})}
    >
      <Styled.CardWrapper>
        <Styled.Card>
          <Styled.Header>
            <FormattedMessage id={heading}>
              {(message) => (
                <Styled.Heading id={headingId}>
                  {message}
                </Styled.Heading>
              )}
            </FormattedMessage>
              {onModalClose && (
                <Styled.CloseModalIcon
                  ref={closeButtonRef}
                  onClick={onModalClose}
                  aria-label={intl.formatMessage({ id: 'i18n:modal:close' })}
                />
              )}
          </Styled.Header>
          {children}
        </Styled.Card>
      </Styled.CardWrapper>
      <Styled.Mask />
    </Styled.ModalWrapper>
  );
});

export default Modal;
