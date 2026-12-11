import { LinkedArchiveTreeSection } from '../types';

export interface State {
  summary: PracticeQuestionsSummary | null;
  // the book whose summary search is in the air or failed, so other triggers (including environment.json's
  // polling) don't search again. changing books resets it.
  summaryRequestedFor: string | null;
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
  // the session's launch token expired; launching again won't help until the user launches rex again
  | { status: 'expired' }
  // the launch url is cached on the assessments client, by assessment id, since it carries the launch token
  | { status: 'ready' };

export interface PracticeLaunchResult {
  sectionId: string;
}
