import type { FocusEvent, HTMLElement } from '@openstax/types/lib.dom';
import React from 'react';
import { addSafeEventListener } from '../domUtils';
import { isElement } from '../guards';

export const onFocusInOrOutHandler =
  (
    ref: React.RefObject<HTMLElement>,
    isEnabled: boolean,
    cb: () => void,
    type: 'focusin' | 'focusout'
  ) =>
  () => {
    const el = ref?.current;
    if (!el) {
      return;
    }

    const handler = (event: FocusEvent) => {
      const target =
        type === 'focusout'
          ? (event.relatedTarget ?? event.target)
          : event.target;

      if (
        type === 'focusout' &&
        (!isElement(target) || !(ref.current as HTMLElement).contains(target))
      ) {
        cb();
      } else if (
        type === 'focusin' &&
        isElement(target) &&
        (ref.current as HTMLElement).contains(target)
      ) {
        cb();
      }
    };

    if (isEnabled) {
      return addSafeEventListener(el, type, handler);
    }
  };

export const useFocusLost = (
  ref: React.RefObject<HTMLElement>,
  isEnabled: boolean,
  cb: () => void
) => {
  React.useEffect(
    () => onFocusInOrOutHandler(ref, isEnabled, cb, 'focusout')(),
    [ref, isEnabled, cb]
  );
};

export const useFocusIn = (
  ref: React.RefObject<HTMLElement>,
  isEnabled: boolean,
  cb: () => void
) => {
  React.useEffect(
    () => onFocusInOrOutHandler(ref, isEnabled, cb, 'focusin')(),
    [ref, isEnabled, cb]
  );
};
