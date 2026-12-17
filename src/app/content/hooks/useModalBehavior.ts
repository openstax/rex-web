import { HTMLElement } from '@openstax/types/lib.dom';
import React from 'react';
import { useOnEsc, useTrapTabNavigation } from '../../reactUtils';
import { useModalFocusManagement } from './useModalFocusManagement';

interface UseModalBehaviorOptions {
  /** Names the element that opened the modal, so focus can return to it (see `captureOpeningElement`). */
  modalId: string;
  onEsc: () => void;
  /** What has focus when the modal opens: the close button, or `modalRef`'s element. */
  initialFocus?: 'closeButton' | 'panel';
}

/**
 * What a modal does for a keyboard user, whatever it looks like: Esc, a Tab trap, initial focus and
 * focus return. Call it in a component that mounts only while the modal is open. Attach `modalRef`
 * to the element that holds everything the user can tab to, and `closeButtonRef` to the close button.
 */
export const useModalBehavior = ({ modalId, onEsc, initialFocus = 'closeButton' }: UseModalBehaviorOptions) => {
  const modalRef = React.useRef<HTMLElement>(null);
  const { closeButtonRef } = useModalFocusManagement({ modalId });

  useOnEsc(true, onEsc);
  useTrapTabNavigation(modalRef);

  React.useEffect(() => {
    if (initialFocus === 'panel') {
      modalRef.current?.focus();
    }
  }, [initialFocus]);

  return { modalRef, closeButtonRef: initialFocus === 'closeButton' ? closeButtonRef : undefined };
};
