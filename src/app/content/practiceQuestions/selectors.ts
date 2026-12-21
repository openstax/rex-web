import { createSelector } from 'reselect';
import * as selectFeatureFlags from '../../featureFlags/selectors';
import * as navigationSelectors from '../../navigation/selectors';
import { practiceQuestionsFeatureFlag } from '../constants';
import * as parentSelectors from '../selectors';
import { modalUrlName } from './constants';
import { getPracticeQuestionsLocationFilters, getSectionAssessmentId } from './utils';

export const localState = createSelector(
  parentSelectors.localState,
  (parentState) => parentState.practiceQuestions
);

export const practiceQuestionsEnabled = createSelector(
  selectFeatureFlags.localState,
  (state) => !!state[practiceQuestionsFeatureFlag]
);

// the summary is only for the book it was loaded for
export const practiceQuestionsSummary = createSelector(
  localState,
  parentSelectors.book,
  (state, book) => state.summary && book && state.summary.bookId === book.id ? state.summary : null
);

export const summaryRequestedFor = createSelector(
  localState,
  (state) => state.summaryRequestedFor
);

export const hasPracticeQuestions = createSelector(
  practiceQuestionsSummary,
  (summary) => Boolean(summary && Object.keys(summary.assessmentIds).length > 0)
);

export const isPracticeQuestionsOpen = createSelector(
  hasPracticeQuestions,
  navigationSelectors.query,
  practiceQuestionsEnabled,
  (hasPQ, query, isEnabled) => hasPQ && query && query.modal === modalUrlName && isEnabled
);

export const practiceQuestionsLocationFilters = createSelector(
  practiceQuestionsSummary,
  parentSelectors.book,
  getPracticeQuestionsLocationFilters
);

export const selectedSection = createSelector(
  localState,
  (state) => state.selectedSection
);

export const selectedSectionAssessmentId = createSelector(
  practiceQuestionsSummary,
  selectedSection,
  (summary, section) => summary && section ? getSectionAssessmentId(summary, section.id) : undefined
);

export const practiceLaunch = createSelector(
  localState,
  (state) => state.launch
);
