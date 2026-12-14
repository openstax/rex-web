import type { Element, Event } from '@openstax/types/lib.dom';
import React from 'react';
import { Highlight } from '@openstax/highlighter';
import { isElement } from '../../../guards';
import { assertDocument } from '../../../utils';

export const useFocusHighlight = (
  showCard: (id: string) => void,
  highlights: Highlight[]
) => {
  const document = assertDocument();
  React.useEffect(() => {
    if (!highlights || highlights.length === 0) return;
    const handler = (event: Event) => {
      let target: EventTarget | null;
      if (event.type === 'click') {
        if (isElement(event.target)) {
          /*
            When clicking on a highlight, the target is a mark element and
            we need to find the first span inside it to get the highlight as expected
          */
          target = event.target.querySelector('span');
        }
      } else {
        target = event.target;
      }
      const highlight = highlights.find(
        (h) =>
          h.elements &&
          (h.elements as Element[]).some(
            (el) =>
              el === target ||
              (!!el &&
                typeof el.contains === 'function' &&
                el.contains(target as Element))
          )
      );

      if (highlight) {
        showCard(highlight.id);
      }
    };

    // Listen for focusin and click events to show the card
    // For some reason when focus using click, the focused element is div main-content
    document.addEventListener('focusin', handler);
    document.addEventListener('click', handler);
    return () => {
      document.removeEventListener('focusin', handler);
      document.removeEventListener('click', handler);
    };
  }, [document, highlights, showCard]);
};
