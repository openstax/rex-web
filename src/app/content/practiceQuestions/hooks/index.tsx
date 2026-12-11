import { receiveUser } from '../../../auth/actions';
import { receiveAssessmentsApiUrl } from '../../../environmentConfigs/actions';
import { receiveFeatureFlags } from '../../../featureFlags/actions';
import { closeModal } from '../../../navigation/hooks/closeModalHook';
import { openModal } from '../../../navigation/hooks/openModalHook';
import { actionHook } from '../../../utils';
import {
  closePracticeQuestions,
  openPracticeQuestions,
  requestPracticeLaunch,
  setSelectedSection,
} from '../actions';
import { modalUrlName } from '../constants';
import { launchHookBody, requestSelectedSectionLaunchHookBody } from './launchPracticeQuestions';
import loadPracticeQuestions, { loadPracticeQuestionsSummaryHookBody } from './locationChange';

export {
  loadPracticeQuestions,
};

export default [
  actionHook(setSelectedSection, requestSelectedSectionLaunchHookBody),
  actionHook(receiveUser, requestSelectedSectionLaunchHookBody),
  actionHook(requestPracticeLaunch, launchHookBody),
  actionHook(receiveFeatureFlags, loadPracticeQuestionsSummaryHookBody),
  actionHook(receiveAssessmentsApiUrl, loadPracticeQuestionsSummaryHookBody),
  actionHook(closePracticeQuestions, closeModal),
  actionHook(openPracticeQuestions, openModal(modalUrlName)),
];
