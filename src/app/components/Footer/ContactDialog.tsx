import React from 'react';
import classNames from 'classnames';
import { MessageEvent } from '@openstax/types/lib.dom';
import { useModalBehavior } from '../../content/hooks/useModalBehavior';
import Modal from '../Modal';

export function ContactDialog({
  isOpen,
  close,
  contactFormParams,
  className,
}: {
  isOpen: boolean;
  close: () => void;
  contactFormParams?: { key: string; value: string }[];
  className?: string;
}) {
  const contactFormUrl = React.useMemo(() => {
    const formUrl = '/embedded/contact';

    if (contactFormParams !== undefined) {
      const params = contactFormParams
        .map(({ key, value }) => encodeURIComponent(`${key}=${value}`))
        .map((p) => `body=${p}`)
        .join('&');

      return `${formUrl}?${params}`;
    }

    return formUrl;
  }, [contactFormParams]);

  return isOpen ? <OpenContactDialog close={close} contactFormUrl={contactFormUrl} className={className} /> : null;
}

function OpenContactDialog({
  close,
  contactFormUrl,
  className,
}: {
  close: () => void;
  contactFormUrl: string;
  className?: string;
}) {
  const { modalRef, closeButtonRef } = useModalBehavior({ modalId: 'contactdialog', onEsc: close });

  return (
    <Modal
      ref={modalRef}
      className={classNames('footer-contact-dialog', className)}
      onModalClose={close}
      heading='i18n:footer:column1:contact-us'
      closeButtonRef={closeButtonRef}
      headingId='contact-dialog-title'
    >
      <iframe id='contact-us' title='contact-us' src={contactFormUrl} />
    </Modal>
  );
}

export function useContactDialog() {
  const [isOpen, setIsOpen] = React.useState(false);
  const open = React.useCallback(() => setIsOpen(true), [setIsOpen]);
  const close = React.useCallback(() => setIsOpen(false), [setIsOpen]);

  React.useEffect(
    () => {
      const win = window;

      const closeOnSubmit = ({ data }: MessageEvent) => {
        if (data === 'CONTACT_FORM_SUBMITTED') {
          close();
        }
      };

      win?.addEventListener('message', closeOnSubmit);
      return () => win?.removeEventListener('message', closeOnSubmit);
    },
    [close]
  );

  return { isOpen, open, close };
}
