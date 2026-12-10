import Sentry from '../../../../helpers/Sentry';
import { assessmentsApiUrl as assessmentsApiUrlSelector } from '../../../environmentConfigs/selectors';
import { query } from '../../../navigation/selectors';
import { AppServices, MiddlewareAPI } from '../../../types';
import { modalQueryParameterName } from '../../constants';
import { isLinkedArchiveTreeSection } from '../../guards';
import { book as bookSelector, bookAndPage } from '../../selectors';
import { Book } from '../../types';
import { findArchiveTreeNodeById } from '../../utils/archiveTreeUtils';
import { receivePracticeQuestionsSummary, setSelectedSection } from '../actions';
import { modalUrlName } from '../constants';
import {
  hasPracticeQuestions,
  practiceQuestionsEnabled,
  practiceQuestionsSummary as practiceQuestionsSummarySelector,
  selectedSection as selectedSectionSelector,
} from '../selectors';
import { buildPracticeQuestionsSummary, getBookOrn, practiceQuestionsAssessmentType } from '../utils';

// composed in /content/locationChange hook because it needs to happen after book load
const loadAndDispatchSummary = async(
  services: MiddlewareAPI & AppServices,
  book: Book,
  assessmentsApiUrl: string
) => {
  try {
    const assessments = await services.assessmentsClient.searchPublicAssessments(assessmentsApiUrl, {
      assessmentType: practiceQuestionsAssessmentType,
      scope: getBookOrn(book.id),
    });

    // the user may have moved to another book while this loaded
    if (bookSelector(services.getState())?.id !== book.id) { return; }

    services.dispatch(receivePracticeQuestionsSummary(buildPracticeQuestionsSummary(book.id, assessments)));
  } catch (error) {
    Sentry.captureException(error);
  }
};

// reads the current state, rather than what a hook saw before it awaited, so it doesn't select an outdated section
const setSection = (services: MiddlewareAPI & AppServices) => {
  const state = services.getState();
  const { book, page } = bookAndPage(state);
  // loading hasPracticeQuestions beacuse the state could be changed by receivePracticeQuestionsSummary
  if (
    !hasPracticeQuestions(state)
    || query(state)[modalQueryParameterName] !== modalUrlName
    || !book
    || !page
  ) { return; }

  const section = findArchiveTreeNodeById(book.tree, page.id);
  // selecting the section again would launch it again
  if (section && isLinkedArchiveTreeSection(section) && selectedSectionSelector(state)?.id !== section.id) {
    services.dispatch(setSelectedSection(section));
  }
};

/**
 * Load the PQ summary for the current book only if it wasn't already loaded. It needs the feature flag and the
 * assessments url, which both come from environment.json, so this also runs when those are received.
 * Additionally set a section if locationChange was fired before they were received.
 */
export const loadPracticeQuestionsSummaryHookBody = (services: MiddlewareAPI & AppServices) => async() => {
  const state = services.getState();
  const { book, page } = bookAndPage(state);
  const isEnabled = practiceQuestionsEnabled(state);
  const assessmentsApiUrl = assessmentsApiUrlSelector(state);
  const summary = practiceQuestionsSummarySelector(state);

  if (!book || !page || !isEnabled || !assessmentsApiUrl || summary !== null) { return; }

  await loadAndDispatchSummary(services, book, assessmentsApiUrl);

  setSection(services);
};

const locationChangeHookBody = (services: MiddlewareAPI & AppServices) => async() => {
  await loadPracticeQuestionsSummaryHookBody(services)();

  setSection(services);
};

export default locationChangeHookBody;
