import Highlighter, { Highlight } from '@openstax/highlighter';
import { NewHighlightSourceTypeEnum } from '@openstax/highlighter/dist/api';
import { HTMLElement } from '@openstax/types/lib.dom';
import flow from 'lodash/fp/flow';
import React from 'react';
import { connect, useSelector } from 'react-redux';
import * as selectAuth from '../../../auth/selectors';
import { useServices } from '../../../context/Services';
import { useFocusIn } from '../../../reactUtils';
import { AppState, Dispatch } from '../../../types';
import { assertDefined, assertDocument } from '../../../utils';
import { highlightStyles } from '../../constants';
import * as selectHighlights from '../../highlights/selectors';
import * as selectSearch from '../../search/selectors';
import * as selectContent from '../../selectors';
import * as contentSelect from '../../selectors';
import { stripIdVersion } from '../../utils/idUtils';
import {
  clearFocusedHighlight,
  createHighlight,
  focusHighlight,
  requestDeleteHighlight,
  setAnnotationChangesPending,
} from '../actions';
import { HighlightData } from '../types';
import { getHighlightLocationFilterForPage } from '../utils';
import { getHighlightBottomOffset, getHighlightTopOffset, getPreferEnd } from './cardUtils';
import { chooseCardView, EditCardView } from './cardView';
import { OVERLAP_CARD_TOP_OFFSET } from './cardStyles';
import DisplayNote from './DisplayNote';
import EditCard from './EditCard';
import scrollHighlightIntoView from './utils/scrollHighlightIntoView';
import showConfirmation from './utils/showConfirmation';
import { useConfirmationToastContext } from '../../components/ConfirmationToast';
import { useIntl } from 'react-intl';


export interface CardProps {
  page: ReturnType<typeof selectContent['bookAndPage']>['page'];
  book: ReturnType<typeof selectContent['bookAndPage']>['book'];
  container?: HTMLElement;
  isActive: boolean;
  lastActive: number;
  isTocOpen: boolean | null;
  hasQuery: boolean;
  highlighter: Highlighter;
  highlight: Highlight;
  create: typeof createHighlight;
  focus: typeof focusHighlight;
  remove: typeof requestDeleteHighlight;
  blur: typeof clearFocusedHighlight;
  setAnnotationChangesPending: typeof setAnnotationChangesPending;
  data?: HighlightData;
  zIndex: number;
  shouldFocusCard: boolean;
  topOffset?: number;
  highlightOffsets?: { top: number; bottom: number };
  onHeightChange: (ref: React.RefObject<HTMLElement>) => void;
  onClose: () => void;
  isHidden: boolean;
  preferEnd: boolean;
}

type CardPropsWithBookAndPage = Omit<CardProps, 'book' | 'page'> & {
  book: Exclude<CardProps['book'], undefined>;
  page: Exclude<CardProps['page'], undefined>;
};

// Upkeep that applies to every highlight, including one with no card on screen, so PreCard runs it.
function useNoteUpkeep(props: CardProps) {
  const annotation = props.data && props.data.annotation;
  const { isActive, highlight, onHeightChange } = props;

  React.useEffect(() => {
    const action = annotation ? 'add' : 'remove';

    highlight.elements.forEach(el =>
      (el as HTMLElement).classList[action]('has-note')
    );
  }, [highlight.elements, annotation]);

  React.useEffect(() => {
    if (!annotation && !isActive) {
      onHeightChange({ current: null });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [annotation, isActive]); // onHeightChange

  return annotation;
}

function useComputedProps(props: CardProps) {
  const annotation = props.data && props.data.annotation;
  const services = useServices();
  const { isActive, highlight, focus, onHeightChange, lastActive } = props;
  const { id } = highlight;
  const [editing, setEditing] = React.useState<boolean>(!annotation);
  const [focusEditor, setFocusEditor] = React.useState<boolean>(false);
  const hasUnsavedHighlight = useSelector(selectHighlights.hasUnsavedHighlight);
  const focusCard = React.useCallback(async() => {
    if (
      !isActive &&
      !assertDocument().activeElement?.closest?.('[data-no-card-activate]') &&
      (!hasUnsavedHighlight || (await showConfirmation(services)))
    ) {
      focus(id);
    }
  }, [isActive, hasUnsavedHighlight, id, focus, services]);
  const element = React.useRef<HTMLElement | null>(null);

  // Wrapper callback that ensures the parent always receives the wrapper ref
  // (element) instead of the inner component's ref when height changes
  const onHeightChangeWrapper = React.useCallback((_ref: React.RefObject<HTMLElement>) => {
    onHeightChange(element as React.RefObject<HTMLElement>);
  }, [onHeightChange, element]);

  const commonProps = React.useMemo(
    () => ({
      highlight: props.highlight,
      isActive: props.isActive,
      onBlur: props.blur,
      onHeightChange: onHeightChangeWrapper,
      ref: element,
      shouldFocusCard: props.shouldFocusCard,
      className: 'highlight-card',
    }),
    [props, onHeightChangeWrapper]
  );

  useFocusIn(element, true, focusCard);

  // Choosing Edit unmounts the focused menu item, so the form has to take focus itself.
  const startEditing = React.useCallback(() => {
    setFocusEditor(true);
    setEditing(true);
  }, []);

  // Child effects run first, so the form has focused itself by the time this clears the request.
  React.useEffect(() => {
    if (focusEditor) {
      setFocusEditor(false);
    }
  }, [focusEditor]);

  React.useEffect(() => {
    if (!lastActive) {
      setEditing(false);
    } else {
      scrollHighlightIntoView(highlight, element);
    }
  }, [element, lastActive, highlight]);

  return React.useMemo(
    () => ({
      focusCard,
      editing,
      setEditing,
      startEditing,
      focusEditor,
      annotation,
      hasUnsavedHighlight,
      commonProps,
    }),
    [annotation, editing, focusCard, startEditing, focusEditor, hasUnsavedHighlight, commonProps]
  );
}

function useLocationFilterId(page: CardProps['page']): string | undefined {
  const locationFilters = useSelector(
    selectHighlights.highlightLocationFilters
  );
  const location = React.useMemo(() => {
    return page && getHighlightLocationFilterForPage(locationFilters, page);
  }, [locationFilters, page]);
  const locationFilterId = location && stripIdVersion(location.id);

  return locationFilterId;
}

function Card(props: CardProps) {
  const locationFilterId = useLocationFilterId(props.page);
  const [highlightRemoved, setHighlightRemoved] = React.useState<boolean>(
    false
  );
  const computedProps = useComputedProps(props);

  if (
    !props.highlight.range ||
    !props.page ||
    !props.book ||
    !locationFilterId ||
    highlightRemoved
  ) {
    return null;
  }

  return (
    <NoteOrCard
      props={props as CardPropsWithBookAndPage}
      setHighlightRemoved={setHighlightRemoved}
      locationFilterId={locationFilterId}
      computedProps={computedProps}
    />
  );
}

type ComputedProps = ReturnType<typeof useComputedProps>;
type CommonProps = ComputedProps['commonProps'];

function NoteOrCard({
  props,
  setHighlightRemoved,
  locationFilterId,
  computedProps,
}: {
  props: CardPropsWithBookAndPage;
  setHighlightRemoved: React.Dispatch<React.SetStateAction<boolean>>;
  locationFilterId: string;
  computedProps: ComputedProps;
}) {
  const {
    focusCard,
    editing,
    setEditing,
    startEditing,
    focusEditor,
    annotation,
    hasUnsavedHighlight,
    commonProps,
  } = computedProps;
  const editCardCommonProps = React.useMemo(
    () => focusEditor ? { ...commonProps, shouldFocusCard: true } : commonProps,
    [commonProps, focusEditor]
  );
  const authenticated = Boolean(useSelector(selectAuth.user));
  const showToast = useConfirmationToastContext();
  const intl = useIntl();
  const onRemove = React.useCallback(() => {
    if (props.data) {
      setHighlightRemoved(true);
      props.remove(props.data, {
        locationFilterId,
        pageId: props.page.id,
      });
      showToast({
        message: intl.formatMessage({ id: 'i18n:highlighting:toast:highlight-delete' }),
      });
    }
  }, [locationFilterId, props, showToast, intl, setHighlightRemoved]);
  const style = highlightStyles.find(
    search => props.data && search.label === props.data.color
  );

  const view = chooseCardView({
    isActive: props.isActive,
    hasNote: Boolean(annotation),
    hasStyle: Boolean(style),
    editing,
    authenticated,
    shouldFocusCard: editCardCommonProps.shouldFocusCard,
    hasUnsavedNote: hasUnsavedHighlight,
  });

  // Calculate dynamic CSS custom properties for positioning
  // Always provide a fallback to ensure cards are positioned correctly
  const topOffset = (props.topOffset !== undefined && !isNaN(props.topOffset))
    ? props.topOffset
    : (getHighlightBottomOffset(props.container, props.highlight) ?? 0);

  // For overlap mode positioning: only compute highlight offset for active cards.
  // When highlightOffsets is provided, use it; otherwise compute from highlight position.
  const highlightOffset = React.useMemo(() => {
    if (!props.isActive) {
      return undefined;
    }

    if (props.preferEnd) {
      return props.highlightOffsets?.bottom
        ?? getHighlightBottomOffset(props.container, props.highlight);
    }

    // When highlightOffsets is provided, subtract OVERLAP_CARD_TOP_OFFSET
    // When computed from DOM, use the value directly (matches original behavior)
    return props.highlightOffsets
      ? props.highlightOffsets.top - OVERLAP_CARD_TOP_OFFSET
      : getHighlightTopOffset(props.container, props.highlight);
  }, [props.isActive, props.preferEnd, props.highlightOffsets, props.container, props.highlight]);

  const cardStyle: React.CSSProperties = {
    ...(topOffset !== undefined && { '--card-top-offset': `${topOffset}px` }),
    ...(props.zIndex !== undefined && { '--card-z-index': props.zIndex }),
    ...(style?.focused !== undefined && { '--highlight-color': style.focused }),
    ...(highlightOffset !== undefined && { '--card-highlight-offset': `${highlightOffset}px` }),
  } as React.CSSProperties;

  // Additional props to pass to the child component (DisplayNote or EditCard)
  const cardElementProps = {
    onClick: focusCard,
    'data-testid': 'card' as const,
    'data-active': props.isActive,
    'data-hidden': props.isHidden,
    'data-toc-open': props.isTocOpen === null || props.isTocOpen,
    'data-has-query': props.hasQuery,
    style: cardStyle,
  };

  if (view === 'none') {
    return null;
  }

  if (view === 'note') {
    return (
      <DisplayNote
        {...commonProps}
        {...cardElementProps}
        onRemove={onRemove}
        onClose={props.onClose}
        highlightStyle={assertDefined(style, 'the note view needs a known highlight style')}
        note={assertDefined(annotation, 'the note view needs a note')}
        focus={props.focus}
        onEdit={startEditing}
      />
    );
  }

  return (
    <EditCardWithOnCreate
      view={view}
      cardProps={props}
      commonProps={editCardCommonProps}
      cardElementProps={cardElementProps}
      locationFilterId={locationFilterId}
      hasUnsavedHighlight={hasUnsavedHighlight}
      setEditing={setEditing}
      onRemove={onRemove}
    />
  );
}

type EditCardProps = {
  view: EditCardView;
  commonProps: CommonProps;
  cardProps: CardPropsWithBookAndPage;
  cardElementProps: object;
  locationFilterId: string;
  onRemove: () => void;
} & Pick<ComputedProps, 'hasUnsavedHighlight' | 'setEditing'>;

function EditCardWithOnCreate({
  view,
  commonProps,
  cardProps,
  cardElementProps,
  locationFilterId,
  hasUnsavedHighlight,
  setEditing,
  onRemove,
}: EditCardProps) {
  const { create, highlight, highlighter, book, page } = cardProps;
  const onCreate = React.useCallback(
    (isDefaultColor: boolean) => {
      create(
        {
          ...highlight.serialize().getApiPayload(highlighter, highlight),
          scopeId: book.id,
          sourceId: page.id,
          sourceMetadata: {
            bookVersion: book.contentVersion,
            pipelineVersion: book.archiveVersion,
          },
          sourceType: NewHighlightSourceTypeEnum.OpenstaxPage,
        },
        {
          isDefaultColor,
          locationFilterId,
          pageId: page.id,
        }
      );
    },
    [book, create, highlight, highlighter, locationFilterId, page.id]
  );
  const stopEditing = React.useCallback(() => setEditing(false), [setEditing]);

  return (
    <EditCard
      view={view}
      {...commonProps}
      {...cardElementProps}
      locationFilterId={locationFilterId}
      hasUnsavedHighlight={hasUnsavedHighlight}
      pageId={cardProps.page.id}
      onCreate={onCreate}
      setAnnotationChangesPending={cardProps.setAnnotationChangesPending}
      onCancel={stopEditing}
      onRemove={onRemove}
      data={cardProps.data}
    />
  );
}

// Styling is expensive and most Cards don't need to render
function PreCard(props: CardProps) {
  const annotation = useNoteUpkeep(props);
  const preferEnd = getPreferEnd();

  if (!annotation && !props.isActive) {
    return null;
  }
  return (
    <Card {...props} preferEnd={preferEnd} />
  );
}

export default connect(
  (state: AppState, ownProps: { highlight: Highlight }) => ({
    ...selectContent.bookAndPage(state),
    data: selectHighlights
      .highlights(state)
      .find(search => search.id === ownProps.highlight.id),
    hasQuery: !!selectSearch.query(state),
    isActive: selectHighlights.focused(state) === ownProps.highlight.id,
    isTocOpen: contentSelect.tocOpen(state),
    lastActive:
      selectHighlights.focused(state) === ownProps.highlight.id &&
      selectHighlights.lastFocused(state),
  }),
  (dispatch: Dispatch) => ({
    blur: flow(clearFocusedHighlight, dispatch),
    create: flow(createHighlight, dispatch),
    focus: flow(focusHighlight, dispatch),
    remove: flow(requestDeleteHighlight, dispatch),
    setAnnotationChangesPending: flow(setAnnotationChangesPending, dispatch),
  })
)(PreCard);
