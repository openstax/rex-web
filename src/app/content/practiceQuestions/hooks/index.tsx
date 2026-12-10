import { receiveUser } from '../../../auth/actions';
import { receiveAssessmentsApiUrl } from '../../../environmentConfigs/actions';
import { receiveFeatureFlags } from '../../../featureFlags/actions';
import { closeModal } from '../../../navigation/hooks/closeModalHook';
import { openModal } from '../../../navigation/hooks/openModalHook';
import { actionHook } from '../../../utils';
import {
  closePracticeQuestions,
  openPracticeQuestions,
  setSelectedSection,
} from '../actions';
import { modalUrlName } from '../constants';
import { launchSelectedSectionHookBody } from './launchPracticeQuestions';
import loadPracticeQuestions, { loadPracticeQuestionsSummaryHookBody } from './locationChange';

export {
  loadPracticeQuestions,
};

export default [
  actionHook(setSelectedSection, launchSelectedSectionHookBody),
  actionHook(receiveUser, launchSelectedSectionHookBody),
  actionHook(receiveFeatureFlags, loadPracticeQuestionsSummaryHookBody),
  actionHook(receiveAssessmentsApiUrl, loadPracticeQuestionsSummaryHookBody),
  actionHook(closePracticeQuestions, closeModal),
  actionHook(openPracticeQuestions, openModal(modalUrlName)),
];
