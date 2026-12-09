import { LinkedArchiveTreeSection } from '../types';

export interface State {
  assessmentsApiUrl: string | null;
  summary: PracticeQuestionsSummary | null;
  selectedSection: LinkedArchiveTreeSection | null;
  launch: PracticeLaunch;
}

export interface PracticeQuestionsSummary {
  bookId: string;
  // keyed by unversioned section id
  assessmentIds: {
    [sectionId: string]: string;
  };
}

export type PracticeLaunch =
  { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; launchUrl: string };

export interface PracticeLaunchResult {
  sectionId: string;
  launchUrl: string;
}
