import { LocationFiltersWithChildren } from '../components/popUp/types';
import { isLinkedArchiveTreeSection } from '../guards';
import { Book, LinkedArchiveTreeSection } from '../types';
import { findArchiveTreeNodeById, flattenArchiveTree } from '../utils/archiveTreeUtils';
import { stripIdVersion } from '../utils/idUtils';
import type { PublicAssessment } from '../../../gateways/createAssessmentsClient';
import { PracticeQuestionsSummary } from './types';

export const practiceQuestionsAssessmentType = 'practiceQuestions';
export const getBookOrn = (bookId: string) => `https://openstax.org/orn/book/${bookId}`;
const pageOrnPrefix = (bookId: string) => `https://openstax.org/orn/book:page/${bookId}:`;

export const getSectionAssessmentId = (summary: PracticeQuestionsSummary, sectionId: string): string | undefined =>
  summary.assessmentIds[stripIdVersion(sectionId)];

// the assessments a book's practice questions search returns, as the summary of which sections have one
export const buildPracticeQuestionsSummary = (
  bookId: string, assessments: PublicAssessment[]
): PracticeQuestionsSummary => {
  const prefix = pageOrnPrefix(bookId);
  const assessmentIds: PracticeQuestionsSummary['assessmentIds'] = {};

  for (const assessment of assessments) {
    for (const [orn, phase] of Object.entries(assessment.topics)) {
      if (phase === 'practice' && orn.startsWith(prefix)) {
        assessmentIds[stripIdVersion(orn.slice(prefix.length))] = assessment.id;
      }
    }
  }

  return { assessmentIds, bookId };
};

export const getPracticeQuestionsLocationFilters = (
  summary: PracticeQuestionsSummary | null, book: Book | undefined
) => {
  // key is an id of a parent of sections stored in a value
  const locationFilters: LocationFiltersWithChildren = new Map();

  if (!book || !summary) { return locationFilters; }

  const tree = flattenArchiveTree(book.tree);

  for (const node of tree) {
    if (isLinkedArchiveTreeSection(node) && getSectionAssessmentId(summary, node.id)) {
      const parentId = stripIdVersion(node.parent.id);
      const parentFilters = locationFilters.get(parentId);
      const currentSections = parentFilters && parentFilters.children ? parentFilters.children : [];
      locationFilters.set(parentId, { section: node.parent, children: [...currentSections, node] });
    }
  }

  return locationFilters;
};

const flattenLocationFilters = (locationFilters: LocationFiltersWithChildren) => {
  let flattened: LinkedArchiveTreeSection[] = [];
  for (const { children } of locationFilters.values()) {
    flattened = flattened.concat(children);
  }
  return flattened;
};

export const getNextPageWithPracticeQuestions = (
  nodeId: string, locationFilters: LocationFiltersWithChildren, book: Book | undefined
) => {
  if (!book) { return; }

  const node = findArchiveTreeNodeById(book.tree, nodeId);

  if (!node) { return; }

  const flatLocationFilters = flattenLocationFilters(locationFilters);
  const flatTree = flattenArchiveTree(book.tree);
  const nodeIndex = flatTree.findIndex((search) => search.id === node.id);
  const remainingNodes = flatTree.slice(nodeIndex + 1).map((section) => stripIdVersion(section.id));

  return flatLocationFilters.find((filter) => remainingNodes.includes(filter.id));
};
