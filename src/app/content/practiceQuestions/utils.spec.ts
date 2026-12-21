import { book } from '../../../test/mocks/archiveLoader';
import { assertDefined } from '../../utils';
import { findArchiveTreeNodeById } from '../utils/archiveTreeUtils';
import { stripIdVersion } from '../utils/idUtils';
import { PracticeQuestionsSummary } from './types';
import {
  buildPracticeQuestionsSummary,
  getNextPageWithPracticeQuestions,
  getPracticeQuestionsLocationFilters,
  getSectionAssessmentId,
} from './utils';

describe('getSectionAssessmentId', () => {
  const summary = { assessmentIds: { pageId: 'assessment-id' }, bookId: 'book' };

  it('returns the assessment id for a section, ignoring the version', () => {
    expect(getSectionAssessmentId(summary, 'pageId')).toEqual('assessment-id');
    expect(getSectionAssessmentId(summary, 'pageId@1')).toEqual('assessment-id');
  });

  it('returns undefined for a section without an assessment', () => {
    expect(getSectionAssessmentId(summary, 'asdasd')).toEqual(undefined);
  });
});

describe('buildPracticeQuestionsSummary', () => {
  it('maps the book\'s sections to the assessments with practice topics for them', () => {
    const pageOrn = (bookId: string, pageId: string) => `https://openstax.org/orn/book:page/${bookId}:${pageId}`;

    expect(buildPracticeQuestionsSummary('book', [
      { id: 'a1', topics: { [pageOrn('book', 'page1')]: 'practice' } },
      { id: 'a2', topics: { [pageOrn('book', 'page2')]: 'practice', [pageOrn('book', 'page3')]: 'practice' } },
      { id: 'a3', topics: { [pageOrn('book', 'page4')]: 'preparedness' } },
      { id: 'a4', topics: { [pageOrn('otherbook', 'page5')]: 'practice' } },
      { id: 'a5', topics: { 'https://openstax.org/orn/book/book': 'practice' } },
    ])).toEqual({
      assessmentIds: { page1: 'a1', page2: 'a2', page3: 'a2' },
      bookId: 'book',
    });
  });
});

describe('getPracticeQuestionsLocationFilters', () => {
  it('returns empty map if book or summary is not truthy', () => {
    expect(getPracticeQuestionsLocationFilters(null, book)).toEqual(new Map());
    expect(getPracticeQuestionsLocationFilters({ assessmentIds: {}, bookId: 'book' }, undefined)).toEqual(new Map());
  });

  it('returns location filters for practice questions', () => {
    const linkedPage1 = assertDefined(findArchiveTreeNodeById(book.tree, 'testbook1-testpage2-uuid'), 'error');
    const linkedPage2 = assertDefined(findArchiveTreeNodeById(book.tree, 'testbook1-testpage11-uuid'), 'error');
    const linkedPage3 = assertDefined(findArchiveTreeNodeById(book.tree, 'testbook1-testpage8-uuid'), 'error');
    const linkedPage4 = assertDefined(findArchiveTreeNodeById(book.tree, 'testbook1-testpage3-uuid'), 'error');
    const summary: PracticeQuestionsSummary = {
      assessmentIds: {
        [stripIdVersion(linkedPage1.id)]: 'assessment-2',
        [stripIdVersion(linkedPage2.id)]: 'assessment-2',
        [stripIdVersion(linkedPage3.id)]: 'assessment-3',
        [stripIdVersion(linkedPage4.id)]: 'assessment-1',
      },
      bookId: book.id,
    };

    const output = new Map([
      ['testbook1-testchapter10', { section: linkedPage1.parent, children: [linkedPage1] }],
      ['testbook1-testchapter1-uuid', { section: linkedPage2.parent, children: [linkedPage2, linkedPage3] }],
      ['testbook1-testchapter2-uuid', { section: linkedPage4.parent, children: [linkedPage4] }],
    ]);

    expect(getPracticeQuestionsLocationFilters(summary, book)).toEqual(output);
  });
});

describe('getNextPageWithPracticeQuestions', () => {
  it('noops for no book', () => {
    expect(getNextPageWithPracticeQuestions('asd', new Map(), undefined)).toEqual(undefined);
  });

  it('noops if node can\'t be found in the book', () => {
    expect(getNextPageWithPracticeQuestions('asd', new Map(), book)).toEqual(undefined);
  });

  it('finds next section with practice questions or undefined if there are no more sections', () => {
    const linkedPage1 = assertDefined(findArchiveTreeNodeById(book.tree, 'testbook1-testpage2-uuid'), 'error');
    const linkedPage3 = assertDefined(findArchiveTreeNodeById(book.tree, 'testbook1-testpage8-uuid'), 'error');
    const linkedPage4 = assertDefined(findArchiveTreeNodeById(book.tree, 'testbook1-testpage3-uuid'), 'error');
    const summary: PracticeQuestionsSummary = {
      assessmentIds: {
        [stripIdVersion(linkedPage1.id)]: 'assessment-2',
        [stripIdVersion(linkedPage3.id)]: 'assessment-3',
        [stripIdVersion(linkedPage4.id)]: 'assessment-1',
      },
      bookId: book.id,
    };
    const locationFilters = getPracticeQuestionsLocationFilters(summary, book);

    expect(getNextPageWithPracticeQuestions(linkedPage1.id, locationFilters, book)).toEqual(linkedPage3);
    expect(getNextPageWithPracticeQuestions(linkedPage3.id, locationFilters, book)).toEqual(linkedPage4);
    expect(getNextPageWithPracticeQuestions(linkedPage4.id, locationFilters, book)).toEqual(undefined);
  });
});
