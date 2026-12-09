import { createStandardAction } from 'typesafe-actions';
import { LinkedArchiveTreeSection } from '../types';
import { PracticeLaunchResult, PracticeQuestionsSummary } from './types';

export const setSelectedSection = createStandardAction(
  'Content/PracticeQuestions/setSelectedSection'
)<LinkedArchiveTreeSection | null>();

export const receiveAssessmentsApiUrl = createStandardAction(
  'Content/PracticeQuestions/receiveAssessmentsApiUrl'
)<string>();

export const receivePracticeQuestionsSummary = createStandardAction(
  'Content/PracticeQuestions/Summary/receive'
)<PracticeQuestionsSummary>();

export const receivePracticeLaunch = createStandardAction(
  'Content/PracticeQuestions/Launch/receive'
)<PracticeLaunchResult>();
export const receivePracticeLaunchError = createStandardAction(
  'Content/PracticeQuestions/Launch/receiveError'
)<{ sectionId: string }>();

export const openPracticeQuestions = createStandardAction('Content/PracticeQuestions/open')<void>();
export const closePracticeQuestions = createStandardAction('Content/PracticeQuestions/close')<void>();
