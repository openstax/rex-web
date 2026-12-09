import React from 'react';
import { FormattedMessage } from 'react-intl';
import { useSelector } from 'react-redux';
import Loader from '../../../components/Loader';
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
  launch: PracticeLaunch;
  section: LinkedArchiveTreeSection | null;
}

function PracticeLaunchFrame({ launch, section }: PracticeLaunchFrameProps) {
  if (launch.status === 'ready') {
    return <iframe
      className="show-practice-questions-frame"
      data-testid='practice-questions-frame'
      src={launch.launchUrl}
      title={sectionTitleText(section)?.trim()}
    />;
  }

  if (launch.status === 'error') {
    return <div className="show-practice-questions-content" role="alert">
      <MaybeSectionTitle />
      <FormattedMessage id='i18n:practice-questions:popup:launch-error'>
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

const ShowPracticeQuestions = () => {
  const {book, page} = useSelector(contentSelectors.bookAndPage);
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
      {assessmentId
        ? <PracticeLaunchFrame launch={launch} section={section} />
        : <NoPracticeQuestions nextSection={nextSection} />
      }
    </PopupBody>
  );
};

export default ShowPracticeQuestions;
