import { Highlight } from '@openstax/highlighter';
import { HighlightColorEnum } from '@openstax/highlighter/dist/api';
import { HTMLTextAreaElement } from '@openstax/types/lib.dom';
import React from 'react';
import defer from 'lodash/fp/defer';
import { useFocusElement } from '../../../../reactUtils';
import { highlightStyles } from '../../../constants';
import Note from '../Note';

export interface AnnotationEditorProps {
  highlight: Highlight;
  hasAnnotation: boolean;
  pendingAnnotation: string;
  shouldFocusCard: boolean;
  onChange: (value: string) => void;
  onColorChange: (color: HighlightColorEnum, isDefault?: boolean) => void;
  textareaRef: React.RefObject<HTMLTextAreaElement>;
}

/**
 * AnnotationEditor - Textarea for editing highlight notes.
 * Initializes highlight color on first focus for new highlights.
 */
export function AnnotationEditor({
  highlight,
  hasAnnotation,
  pendingAnnotation,
  shouldFocusCard,
  onChange,
  onColorChange,
  textareaRef,
}: AnnotationEditorProps) {
  const initializeColor = React.useCallback(() => {
    if (!highlight.getStyle()) {
      textareaRef.current?.blur();

      onColorChange(highlightStyles[0].label, true);

      const setFocus = () => {
        textareaRef.current?.focus();
      };

      setFocus();
      defer(setFocus);
    }
  }, [onColorChange, highlight, textareaRef]);

  useFocusElement(textareaRef, shouldFocusCard);

  return (
    <Note
      textareaRef={textareaRef}
      note={pendingAnnotation}
      onFocus={initializeColor}
      onChange={onChange}
      edit={hasAnnotation}
    />
  );
}
