/**
 * The card for creating a highlight or editing its note. The caller chooses the view (see
 * `chooseCardView`): the login box, the "create highlight" prompt, or the editor.
 *
 * - `EditCard/AuthenticationGate.tsx` - the card frame and the login and prompt views
 * - `EditCard/hooks.ts` - removing, changing the colour and saving
 * - `EditCard/ActionButtons.tsx` - Save and Cancel buttons
 * - `EditCard/AnnotationEditor.tsx` - the note textarea
 */

import { Highlight } from '@openstax/highlighter';
import { FocusEvent, HTMLElement, HTMLTextAreaElement } from '@openstax/types/lib.dom';
import React from 'react';
import { useAnalyticsEvent } from '../../../../helpers/analytics';
import { ButtonGroup } from '../../../components/Button';
import { useOnEsc, useTrapTabNavigation } from '../../../reactUtils';
import { MAIN_CONTENT_ID } from '../../../context/constants';
import { assertDefined, assertDocument } from '../../../utils';
import { useIntl } from 'react-intl';
import {
  clearFocusedHighlight,
  setAnnotationChangesPending as setAnnotationChangesPendingAction,
} from '../actions';
import { useConfirmationToastContext } from '../../components/ConfirmationToast';
import { HighlightData } from '../types';
import { EditCardView } from './cardView';
import ColorPicker from './ColorPicker';
import Confirmation from './Confirmation';
import { LoginOrEdit } from './EditCard/AuthenticationGate';
import { SaveButton, CancelButton } from './EditCard/ActionButtons';
import { AnnotationEditor } from './EditCard/AnnotationEditor';
import { useOnRemove, useOnColorChange, useSaveAnnotation } from './EditCard/hooks';
import './EditCard.css';

export interface EditCardProps {
  view: EditCardView;
  isActive: boolean;
  hasUnsavedHighlight: boolean;
  highlight: Highlight;
  locationFilterId: string;
  pageId: string;
  onCreate: (isDefaultColor: boolean) => void;
  onBlur: typeof clearFocusedHighlight;
  setAnnotationChangesPending: typeof setAnnotationChangesPendingAction;
  onRemove: () => void;
  onCancel: () => void;
  onHeightChange: (ref: React.RefObject<HTMLElement>) => void;
  data?: HighlightData;
  className: string;
  shouldFocusCard: boolean;
  minimize?: boolean;
  onClick?: () => void;
  style?: React.CSSProperties;
  'data-testid'?: string;
  'data-active'?: boolean;
  'data-hidden'?: boolean;
  'data-toc-open'?: boolean;
  'data-has-query'?: boolean;
}

// tslint:disable-next-line:variable-name
const EditCard = React.forwardRef<HTMLElement, EditCardProps>((props, ref) => {
  const element = React.useRef<HTMLElement>(null);
  const isNewSelection = props.highlight.elements.length === 0;

  return (
    <LoginOrEdit
      className={`edit-card ${props.className || ''}`}
      isNewSelection={isNewSelection}
      view={props.view}
      onBlur={props.onBlur}
      fref={ref}
      elementRef={element}
      onClick={props.onClick}
      data-testid={props['data-testid']}
      data-active={props['data-active']}
      data-hidden={props['data-hidden']}
      data-toc-open={props['data-toc-open']}
      data-has-query={props['data-has-query']}
      style={props.style}
    >
      <ActiveEditCard {...props} element={element} isNewSelection={isNewSelection} />
    </LoginOrEdit>
  );
});

type EditMode = 'viewing' | 'editing' | 'confirmingDelete';

type ActiveEditCardProps = EditCardProps & {
  element: React.RefObject<HTMLElement>;
  isNewSelection: boolean;
};

/**
 * The editor: colour picker, note textarea and Save/Cancel. Clicking the main content hides the
 * card unless the note is being edited, and Tab stays inside an existing highlight's form.
 */
function ActiveEditCard({
  element,
  isNewSelection,
  isActive,
  hasUnsavedHighlight,
  highlight,
  locationFilterId,
  pageId,
  data,
  shouldFocusCard,
  onCreate,
  onBlur,
  setAnnotationChangesPending,
  onRemove,
  onCancel,
  onHeightChange,
}: ActiveEditCardProps) {
  const savedAnnotation = data?.annotation ?? '';
  const [pendingAnnotation, setPendingAnnotation] = React.useState<string>(savedAnnotation);
  const [mode, setMode] = React.useState<EditMode>(savedAnnotation ? 'editing' : 'viewing');
  const editingAnnotation = mode === 'editing';

  const resetAnnotation = React.useCallback(() => {
    setPendingAnnotation(savedAnnotation);
  }, [savedAnnotation]);

  const onAnnotationChange = React.useCallback((newValue: string) => {
    setPendingAnnotation(newValue);
    setMode('editing');
  }, []);

  // The store's unsaved flag follows the draft. It is written only when the draft changes, so
  // other writers (focus changes, the discard dialog) are not overridden.
  const unsaved = pendingAnnotation !== savedAnnotation;
  const syncedUnsaved = React.useRef(false);
  React.useEffect(() => {
    if (unsaved !== syncedUnsaved.current) {
      syncedUnsaved.current = unsaved;
      setAnnotationChangesPending(unsaved);
    }
  }, [unsaved, setAnnotationChangesPending]);

  // Esc in an emptied textarea (Note) and cancelEditing both announce hideCardEvent. The card
  // leaves edit mode, which for an annotated highlight collapses it to its note display, so Tab
  // continues past it.
  const leaveEditing = React.useCallback(() => {
    resetAnnotation();
    setMode('viewing');
    onCancel();
  }, [resetAnnotation, onCancel]);

  React.useEffect(() => {
    const document = assertDocument();
    document.addEventListener('hideCardEvent', leaveEditing);
    return () => document.removeEventListener('hideCardEvent', leaveEditing);
  }, [leaveEditing]);

  // Removing the editor discards the draft, whichever listener got there first.
  const setAnnotationChangesPendingRef = React.useRef(setAnnotationChangesPending);
  setAnnotationChangesPendingRef.current = setAnnotationChangesPending;
  React.useEffect(() => () => {
    setAnnotationChangesPendingRef.current(false);
  }, []);

  const cancelEditing = React.useCallback((e?: React.FormEvent) => {
    e?.preventDefault();
    assertDocument().dispatchEvent(new CustomEvent('hideCardEvent', { bubbles: true }));
  }, []);

  useOnEsc(isActive && editingAnnotation && Boolean(data), cancelEditing);

  const blurIfNotEditing = React.useCallback(() => {
    if (!hasUnsavedHighlight && !editingAnnotation) {
      onBlur();
    }
  }, [onBlur, hasUnsavedHighlight, editingAnnotation]);

  /**
   * When focus moves to main content, hide the card if the highlight hasn't been created yet.
   * The selection is kept; the card stays hidden until the selection changes.
   */
  const blurOnContentFocus = React.useCallback(
    ({ target }: FocusEvent) => {
      const targetAsNode = target as HTMLElement;
      const mainEl = document?.getElementById(MAIN_CONTENT_ID);

      if (!data?.color && targetAsNode !== mainEl && mainEl?.contains(targetAsNode)) {
        blurIfNotEditing();
      }
    },
    [blurIfNotEditing, data?.color]
  );

  React.useEffect(() => {
    document?.addEventListener('focusin', blurOnContentFocus);
    return () => document?.removeEventListener('focusin', blurOnContentFocus);
  }, [blurOnContentFocus]);

  React.useEffect(() => {
    if (element.current) {
      onHeightChange(element);
    }
  }, [element, onHeightChange]);

  const trackShowCreate = useAnalyticsEvent('showCreate');

  React.useEffect(() => {
    if (!data) {
      trackShowCreate();
    }
  }, [data, trackShowCreate]);

  const showToast = useConfirmationToastContext();
  const intl = useIntl();

  const onColorChange = useOnColorChange({
    highlight,
    data,
    locationFilterId,
    pageId,
    onCreate,
  });

  const rawSaveAnnotation = useSaveAnnotation(
    { data, pageId, locationFilterId, highlight, onCancel },
    element,
    pendingAnnotation
  );

  const saveAnnotation = React.useCallback(
    (toSave: HighlightData) => {
      rawSaveAnnotation(toSave);
      showToast({
        message: intl.formatMessage({ id: 'i18n:highlighting:toast:save-success' }),
      });
    },
    [rawSaveAnnotation, showToast, intl]
  );

  // Saving an emptied note asks for confirmation, since that deletes the note.
  const onSave = React.useCallback(
    (e: React.FormEvent) => {
      const definedData = assertDefined(data, 'Can\'t save a note on a highlight that doesn\'t exist');

      e.preventDefault();

      if (pendingAnnotation === '' && definedData.annotation) {
        setMode('confirmingDelete');
      } else {
        setMode('viewing');
        saveAnnotation(definedData);
      }
    },
    [data, pendingAnnotation, saveAnnotation]
  );

  const removeHighlight = useOnRemove({ data, onRemove }, pendingAnnotation);

  const ref = React.useRef<HTMLElement>(null);
  const annotationEditorRef = React.useRef<HTMLTextAreaElement>(null);

  // Trap Tab within an existing highlight's edit form so focus cycles its controls. A new
  // selection's create form instead hands its boundaries to the highlight Tab-routing (see
  // CardWrapper), which moves focus out to the content; the data-editing marker below tells that
  // router the trap is in control. editingAnnotation is the re-attach dep so the trap re-scans
  // focusables when Save/Cancel appear.
  const trapActive = !isNewSelection;
  useTrapTabNavigation(ref, editingAnnotation, undefined, trapActive);

  return (
    <div ref={ref} data-editing={trapActive ? 'true' : undefined}>
      <ColorPicker
        color={data?.color}
        onChange={onColorChange}
        onRemove={removeHighlight}
      />

      <AnnotationEditor
        textareaRef={annotationEditorRef}
        highlight={highlight}
        hasAnnotation={Boolean(data?.annotation)}
        pendingAnnotation={pendingAnnotation}
        shouldFocusCard={shouldFocusCard}
        onChange={onAnnotationChange}
        onColorChange={onColorChange}
      />

      {editingAnnotation && data && (
        <ButtonGroup>
          <SaveButton onClick={onSave} />
          <CancelButton onClick={cancelEditing} />
        </ButtonGroup>
      )}

      {mode === 'confirmingDelete' && data && (
        <Confirmation
          data-testid='confirm-delete'
          data-analytics-region='highlighting-delete-note'
          message='i18n:highlighting:confirmation:delete-note'
          confirmMessage='i18n:highlighting:button:delete'
          onConfirm={() => {
            // use raw to avoid announcing "highlight saved" before "highlight deleted"
            setMode('viewing');
            rawSaveAnnotation(data);
            showToast({
              message: intl.formatMessage({ id: 'i18n:highlighting:toast:note-delete' }),
            });
          }}
          onCancel={() => {
            setMode('editing');
            resetAnnotation();
            // The confirmation had focus; without this it falls to <body> when it unmounts.
            annotationEditorRef.current?.focus();
          }}
        />
      )}
    </div>
  );
}

// tslint:disable-next-line
export default EditCard;
