import Sentry from '../../../../helpers/Sentry';
import { SessionExpiredError } from '../../../errors/applicationErrors';
import { user as userSelector } from '../../../auth/selectors';
import { assessmentsApiUrl as assessmentsApiUrlSelector } from '../../../environmentConfigs/selectors';
import { ActionHookBody, AppServices, MiddlewareAPI } from '../../../types';
import { book as bookSelector } from '../../selectors';
import {
  receivePracticeLaunch,
  receivePracticeLaunchError,
  requestPracticeLaunch,
} from '../actions';
import {
  isPracticeQuestionsOpen,
  practiceLaunch as practiceLaunchSelector,
  selectedSection as selectedSectionSelector,
  selectedSectionAssessmentId,
} from '../selectors';

// assessments uses the platform and scope to keep each book's practice progress separate
export const practiceLaunchPlatform = 'rex';

/*
 * Requests a launch of the selected section, if the popup is open, the section has an assessment and nothing has
 * launched it yet. A launch needs a user, so this runs when a section is selected, when the user is received (the
 * popup can open before we know who is logged in), and when the popup opens on the section that is already selected.
 */
export const requestSelectedSectionLaunch = (services: MiddlewareAPI & AppServices) => {
  const state = services.getState();
  const section = selectedSectionSelector(state);

  if (
    !isPracticeQuestionsOpen(state)
    || !section || !selectedSectionAssessmentId(state) || !assessmentsApiUrlSelector(state)
    || !userSelector(state)
    || practiceLaunchSelector(state).status !== 'idle'
  ) { return; }

  services.dispatch(requestPracticeLaunch({ sectionId: section.id }));
};

export const requestSelectedSectionLaunchHookBody = (services: MiddlewareAPI & AppServices) => () =>
  requestSelectedSectionLaunch(services);

export const launchHookBody: ActionHookBody<typeof requestPracticeLaunch> = (services) => async({ payload }) => {
  const state = services.getState();
  const book = bookSelector(state);
  const assessmentId = selectedSectionAssessmentId(state);
  const assessmentsApiUrl = assessmentsApiUrlSelector(state);
  const launch = practiceLaunchSelector(state);

  if (
    !book || !assessmentId || !assessmentsApiUrl
    || selectedSectionSelector(state)?.id !== payload.sectionId
    || launch.status !== 'loading'
  ) { return; }

  // every request starts a new loading launch, so a result is only used if its launch is still the current one
  const isCurrentLaunch = () => practiceLaunchSelector(services.getState()) === launch;

  try {
    // the client caches the launch url, which carries the launch token, so it stays out of redux
    await services.assessmentsClient.launchEmbed(assessmentsApiUrl, {
      assessmentId,
      bookId: book.id,
      // practice is never graded, so students can keep retrying
      options: { unlimited_attempts: true },
      platform: practiceLaunchPlatform,
      registrationScope: book.id,
    });
    if (isCurrentLaunch()) {
      services.dispatch(receivePracticeLaunch({ sectionId: payload.sectionId }));
    }
  } catch (error) {
    // an expired session isn't a failure to report, the user just has to launch rex again
    const expired = error instanceof SessionExpiredError;
    if (!expired) {
      Sentry.captureException(error);
    }
    if (isCurrentLaunch()) {
      services.dispatch(receivePracticeLaunchError({ expired, sectionId: payload.sectionId }));
    }
  }
};
