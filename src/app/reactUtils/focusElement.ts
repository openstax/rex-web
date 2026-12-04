import type { HTMLElement } from '@openstax/types/lib.dom';
import React from 'react';

export const useDrawFocus = <E extends HTMLElement = HTMLElement>() => {
  const ref = React.useRef<E>(null);

  React.useEffect(() => {
    if (ref && ref.current) {
      ref.current.focus();
    }
  }, [ref]);

  return ref;
};

export const useFocusElement = (
  element: React.RefObject<HTMLElement>,
  shouldFocus: boolean
) => {
  React.useEffect(() => {
    if (shouldFocus && element.current) {
      element.current.focus();
    }
  }, [element, shouldFocus]);
};
