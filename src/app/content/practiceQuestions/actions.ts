import { createStandardAction } from 'typesafe-actions';
import { LinkedArchiveTreeSection } from '../types';
import { PracticeLaunchResult, PracticeQuestionsSummary } from './types';

export const setSelectedSection = createStandardAction(
  'Content/PracticeQuestions/setSelectedSection'
)<LinkedArchiveTreeSection | null>();

export const requestPracticeQuestionsSummary = createStandardAction(
  'Content/PracticeQuestions/Summary/request'
)<string>();
export const receivePracticeQuestionsSummaryError = createStandardAction(
  'Content/PracticeQuestions/Summary/receiveError'
)<string>();
export const receivePracticeQuestionsSummary = createStandardAction(
  'Content/PracticeQuestions/Summary/receive'
)<PracticeQuestionsSummary>();

export const requestPracticeLaunch = createStandardAction(
  'Content/PracticeQuestions/Launch/request'
)<{ sectionId: string }>();
// the popup closed, so the next time it opens it launches again
export const resetPracticeLaunch = createStandardAction('Content/PracticeQuestions/Launch/reset')<void>();
export const receivePracticeLaunch = createStandardAction(
  'Content/PracticeQuestions/Launch/receive'
)<PracticeLaunchResult>();
export const receivePracticeLaunchError = createStandardAction(
  'Content/PracticeQuestions/Launch/receiveError'
)<{ sectionId: string }>();

export const openPracticeQuestions = createStandardAction('Content/PracticeQuestions/open')<void>();
export const closePracticeQuestions = createStandardAction('Content/PracticeQuestions/close')<void>();
