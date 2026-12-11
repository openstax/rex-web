import { HTMLElement, HTMLIFrameElement, MessageEvent } from '@openstax/types/lib.dom';
import React from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { useSelector } from 'react-redux';
import Loader from '../../../components/Loader';
import { useServices } from '../../../context/Services';
import { focusableItemQuery } from '../../../reactUtils/tabbable';
import { assertWindow } from '../../../utils';
import * as contentSelectors from '../../selectors';
import LoaderWrapper from '../../styles/LoaderWrapper';
import { PopupBody } from '../../styles/PopupStyles';
import { LinkedArchiveTreeSection } from '../../types';
import { splitTitleParts } from '../../utils/archiveTreeUtils';
import * as pqSelectors from '../selectors';
import { PracticeLaunch } from '../types';
import { getNextPageWithPracticeQuestions } from '../utils';
import EmptyScreen, { EmptyScreenStatus } from './EmptyScreen';
import Filters from './Filters';
import './ShowPracticeQuestions.css';

function MaybeSectionTitle() {
  const section = useSelector(pqSelectors.selectedSection);

  if (!section) {
    return null;
  }

  return (
    <h2
      className="show-practice-questions-section-title"
      tabIndex={-1}
      dangerouslySetInnerHTML={{ __html: section.title }}
    />
  );
}

// Export for backward compatibility with tests
export const SectionTitle = MaybeSectionTitle;

const sectionTitleText = (section: LinkedArchiveTreeSection | null) =>
  section ? splitTitleParts(section.title).join(' ') : undefined;

// the assessments ui handles the questions, navigation, and feedback inside the frame
interface PracticeLaunchFrameProps {
  assessmentId: string;
  launch: PracticeLaunch;
  section: LinkedArchiveTreeSection | null;
  dialogRef: React.RefObject<HTMLElement>;
  onUnhandledEscape: () => void;
}

/*
 * key presses in the frame don't reach the popup's escape handler, so the assessment tells us about the escape
 * presses it didn't handle itself. only messages from the frame, at the launch's origin, are trusted.
 */
const useUnhandledEscape = (
  frame: React.RefObject<HTMLIFrameElement>,
  launchUrl: string | undefined,
  onUnhandledEscape: () => void
) => {
  React.useEffect(() => {
    if (!launchUrl) { return; }

    const win = assertWindow();
    const launchOrigin = new URL(launchUrl).origin;

    const handler = (event: MessageEvent) => {
      if (
        event.origin === launchOrigin &&
        event.source === frame.current?.contentWindow &&
        event.data?.type === 'UnhandledEscape'
      ) {
        onUnhandledEscape();
      }
    };

    win.addEventListener('message', handler);
    return () => win.removeEventListener('message', handler);
  }, [frame, launchUrl, onUnhandledEscape]);
};

interface FrameEndSentinelProps {
  frame: React.RefObject<HTMLIFrameElement>;
  launchUrl: string;
  dialogRef: React.RefObject<HTMLElement>;
}

/*
 * the dialog's tab trap only sees key presses in this document, so tabbing past the frame's last control would
 * leave the dialog. this sits after the frame to catch that: focus arriving from the frame (forward) goes to the
 * dialog's first control, and focus arriving from the dialog (the trap wrapping shift+tab) goes to the frame's
 * last control. this document can only focus the frame itself, so the frame is asked to place focus.
 */
function FrameEndSentinel({ frame, launchUrl, dialogRef }: FrameEndSentinelProps) {
  const onFocus = (event: React.FocusEvent<HTMLSpanElement>) => {
    const from = event.relatedTarget;

    // focus leaving a cross origin frame has no related target in this document
    if (!from || from === frame.current) {
      const first = dialogRef.current?.querySelector(focusableItemQuery) as HTMLElement | null | undefined;
      first?.focus();
    } else {
      // focus the frame first, the frame can't take focus from this document by itself
      frame.current?.focus();
      frame.current?.contentWindow?.postMessage(
        { position: 'last', type: 'FocusPlacement' },
        new URL(launchUrl).origin
      );
    }
  };

  return <span
    className="show-practice-questions-frame-end"
    data-testid='practice-questions-frame-end'
    tabIndex={0}
    onFocus={onFocus}
  />;
}

function PracticeLaunchFrame({
  assessmentId, launch, section, dialogRef, onUnhandledEscape,
}: PracticeLaunchFrameProps) {
  const { assessmentsClient } = useServices();
  const intl = useIntl();
  const frame = React.useRef<HTMLIFrameElement>(null);
  // read once per ready launch: a later, superseded launch of the same assessment can replace the cached url,
  // and reading it again on an unrelated render would reload the frame
  const launchUrl = React.useMemo(
    () => launch.status === 'ready' ? assessmentsClient.cachedLaunchUrl(assessmentId) : undefined,
    [launch, assessmentId, assessmentsClient]
  );
  useUnhandledEscape(frame, launchUrl, onUnhandledEscape);

  if (launchUrl) {
    return <>
      <iframe
        ref={frame}
        className="show-practice-questions-frame"
        data-testid='practice-questions-frame'
        src={launchUrl}
        title={intl.formatMessage(
          { id: 'i18n:practice-questions:popup:frame-title' },
          { section: sectionTitleText(section)?.trim() }
        )}
      />
      <FrameEndSentinel frame={frame} launchUrl={launchUrl} dialogRef={dialogRef} />
    </>;
  }

  // ready without a cached url shouldn't happen, but a loader would never finish, so treat it as an error
  if (launch.status === 'error' || launch.status === 'ready' || launch.status === 'expired') {
    return <div className="show-practice-questions-content" role="alert">
      <MaybeSectionTitle />
      <FormattedMessage id={launch.status === 'expired'
        ? 'i18n:practice-questions:popup:session-expired'
        : 'i18n:practice-questions:popup:launch-error'}>
        {(msg) => <p className="show-practice-questions-error">{msg}</p>}
      </FormattedMessage>
    </div>;
  }

  return <LoaderWrapper><Loader large /></LoaderWrapper>;
}

function NoPracticeQuestions({ nextSection }: { nextSection: LinkedArchiveTreeSection | undefined }) {
  return <div className="show-practice-questions-content">
    <MaybeSectionTitle />
    <div role="status">
      <EmptyScreenStatus />
    </div>
    {nextSection ? <EmptyScreen nextSection={nextSection} /> : null}
  </div>;
}

interface ShowPracticeQuestionsProps {
  dialogRef: React.RefObject<HTMLElement>;
  onUnhandledEscape: () => void;
}

const ShowPracticeQuestions = ({ dialogRef, onUnhandledEscape }: ShowPracticeQuestionsProps) => {
  const {book, page} = useSelector(contentSelectors.bookAndPage);
  const pageNotFound = useSelector(contentSelectors.pageNotFound);
  const locationFilters = useSelector(pqSelectors.practiceQuestionsLocationFilters);
  const section = useSelector(pqSelectors.selectedSection);
  const assessmentId = useSelector(pqSelectors.selectedSectionAssessmentId);
  const launch = useSelector(pqSelectors.practiceLaunch);
  const nextSection = React.useMemo(() => {
    const currentSectionId = section ? section.id : page ? page.id : null;
    return currentSectionId ? getNextPageWithPracticeQuestions(currentSectionId, locationFilters, book) : undefined;
  }, [book, page, section, locationFilters]);

  return (
    <PopupBody
      className="show-practice-questions-body"
      data-testid='show-practice-questions-body'
      data-analytics-region='PQ popup'
      data-analytics-location={sectionTitleText(section) || 'section not loaded'}
    >
      <Filters />
      {!page && !pageNotFound
        // the section is selected once the page loads, so there's nothing to show yet
        ? <LoaderWrapper><Loader large /></LoaderWrapper>
        : assessmentId
          ? <PracticeLaunchFrame
            assessmentId={assessmentId}
            launch={launch}
            section={section}
            dialogRef={dialogRef}
            onUnhandledEscape={onUnhandledEscape}
          />
          : <NoPracticeQuestions nextSection={nextSection} />
      }
    </PopupBody>
  );
};

export default ShowPracticeQuestions;
