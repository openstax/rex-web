import Sentry from '../../../../helpers/Sentry';
import { assessmentsApiUrl as assessmentsApiUrlSelector } from '../../../environmentConfigs/selectors';
import { query } from '../../../navigation/selectors';
import { AppServices, MiddlewareAPI } from '../../../types';
import { modalQueryParameterName } from '../../constants';
import { isLinkedArchiveTreeSection } from '../../guards';
import { book as bookSelector, bookAndPage } from '../../selectors';
import { Book } from '../../types';
import { findArchiveTreeNodeById } from '../../utils/archiveTreeUtils';
import {
  receivePracticeQuestionsSummary,
  receivePracticeQuestionsSummaryError,
  requestPracticeQuestionsSummary,
  setSelectedSection,
} from '../actions';
import { modalUrlName } from '../constants';
import {
  hasPracticeQuestions,
  practiceLaunch as practiceLaunchSelector,
  practiceQuestionsEnabled,
  practiceQuestionsSummary as practiceQuestionsSummarySelector,
  selectedSection as selectedSectionSelector,
  summaryRequestedFor as summaryRequestedForSelector,
} from '../selectors';
import { buildPracticeQuestionsSummary, getBookOrn, practiceQuestionsAssessmentType } from '../utils';

// composed in /content/locationChange hook because it needs to happen after book load
const loadAndDispatchSummary = async(
  services: MiddlewareAPI & AppServices,
  book: Book,
  assessmentsApiUrl: string
) => {
  services.dispatch(requestPracticeQuestionsSummary(book.id));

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
    services.dispatch(receivePracticeQuestionsSummaryError(book.id));
  }
};

/*
 * While the popup is open, matches the selection to the current page: its section, or none for a page that
 * isn't a section, which shows the empty screen. Reads the current state, rather than what a hook saw before
 * it awaited, so it doesn't select an outdated section.
 */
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

  const node = findArchiveTreeNodeById(book.tree, page.id);
  const section = node && isLinkedArchiveTreeSection(node) ? node : null;
  const isSelected = (selectedSectionSelector(state)?.id ?? null) === (section?.id ?? null);

  // reselecting the section launches it again, so it's only done to retry a launch that failed
  if (!isSelected || (section && practiceLaunchSelector(state).status === 'error')) {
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

  if (
    !book || !page || !isEnabled || !assessmentsApiUrl
    // loaded, or another trigger is already loading it
    || summary !== null || summaryRequestedForSelector(state) === book.id
  ) { return; }

  await loadAndDispatchSummary(services, book, assessmentsApiUrl);

  setSection(services);
};

const locationChangeHookBody = (services: MiddlewareAPI & AppServices) => async() => {
  await loadPracticeQuestionsSummaryHookBody(services)();

  setSection(services);
};

export default locationChangeHookBody;
