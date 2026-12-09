import { AppState } from '../../types';
import { practiceQuestionsFeatureFlag } from '../constants';
import { modalUrlName } from './constants';
import { initialState } from './reducer';
import * as selectors from './selectors';
import { State } from './types';

const summary = { assessmentIds: { asd: 'assessment-id' }, bookId: 'book-id' };

const makeState = ({
  practiceQuestions = {},
  featureFlags = { [practiceQuestionsFeatureFlag]: true },
  query = { modal: modalUrlName },
  bookId = 'book-id',
}: {
  practiceQuestions?: Partial<State>;
  featureFlags?: Record<string, boolean>;
  query?: Record<string, string>;
  bookId?: string;
}) => ({
  content: {
    book: { id: bookId },
    practiceQuestions: { ...initialState, summary, ...practiceQuestions },
  },
  featureFlags,
  navigation: { query },
} as any) as AppState;

describe('practiceQuestionsSummary', () => {
  it('returns the summary for the current book', () => {
    expect(selectors.practiceQuestionsSummary(makeState({}))).toBe(summary);
  });

  it('returns null for a summary loaded for another book', () => {
    expect(selectors.practiceQuestionsSummary(makeState({ bookId: 'other-book' }))).toBe(null);
  });
});

describe('selectedSectionAssessmentId', () => {
  it('returns the selected section\'s assessment', () => {
    expect(selectors.selectedSectionAssessmentId(makeState({
      practiceQuestions: { selectedSection: { id: 'asd' } as any },
    }))).toEqual('assessment-id');
  });

  it('returns undefined without a selected section', () => {
    expect(selectors.selectedSectionAssessmentId(makeState({}))).toEqual(undefined);
  });
});

describe('isPracticeQuestionsOpen', () => {
  it('returns true if has practice questions and has modal url and ff is enabled', () => {
    expect(selectors.isPracticeQuestionsOpen(makeState({}))).toBe(true);
  });

  it('returns false if doesnt have practice questions', () => {
    expect(selectors.isPracticeQuestionsOpen(makeState({ practiceQuestions: { summary: null } }))).toBe(false);
    expect(selectors.isPracticeQuestionsOpen(makeState({
      practiceQuestions: { summary: { assessmentIds: {}, bookId: 'book-id' } },
    }))).toBe(false);
  });

  it('returns false if doesnt have modal url', () => {
    expect(selectors.isPracticeQuestionsOpen(makeState({ query: {} }))).toBe(false);
  });

  it('returns false if ff is not enabled', () => {
    expect(selectors.isPracticeQuestionsOpen(makeState({ featureFlags: {} }))).toBe(false);
  });
});
