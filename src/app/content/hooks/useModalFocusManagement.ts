import React from 'react';
import { clearOpeningElement, getOpeningElement } from '../utils/focusManager';
import { HTMLElement } from '@openstax/types/lib.dom';

interface UseModalFocusManagementOptions {
  modalId: string;
  /** Pass `false` while a modal that stays mounted is closed. Defaults to `true`, for a modal that only mounts when open. */
  isOpen?: boolean;
}

function closeButtonRef(element: HTMLElement | null) {
  element?.focus();
}

/**
 * Focus management for a modal, following WCAG:
 * - `closeButtonRef` focuses the close button when it mounts.
 * - When the modal closes, or unmounts while open, focus returns to the element that opened it.
 *   The opener is the element recorded by `captureOpeningElement(modalId)`.
 */
export const useModalFocusManagement = ({
  modalId,
  isOpen = true,
}: UseModalFocusManagementOptions) => {
  React.useLayoutEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    const openingElement = getOpeningElement(modalId);

    return () => {
      if (openingElement) {
        openingElement.focus();
        clearOpeningElement(modalId);
      }
    };
  }, [isOpen, modalId]);

  return { closeButtonRef };
};
