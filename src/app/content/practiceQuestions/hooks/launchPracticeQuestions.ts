import Sentry from '../../../../helpers/Sentry';
import { user as userSelector } from '../../../auth/selectors';
import { AppServices, MiddlewareAPI } from '../../../types';
import { book as bookSelector } from '../../selectors';
import { receivePracticeLaunch, receivePracticeLaunchError } from '../actions';
import {
  assessmentsApiUrl as assessmentsApiUrlSelector,
  practiceLaunch as practiceLaunchSelector,
  selectedSection as selectedSectionSelector,
  selectedSectionAssessmentId,
} from '../selectors';

// assessments uses the platform and scope to keep each book's practice progress separate
export const practiceLaunchPlatform = 'rex';

/*
 * Launches the selected section's assessment, once there is a user to launch it for. Selecting a section that
 * has an assessment puts the launch in loading, so this runs both when a section is selected and when the user
 * is received, for when the popup opens before we know who is logged in.
 */
export const launchSelectedSectionHookBody = (services: MiddlewareAPI & AppServices) => async() => {
  const state = services.getState();
  const book = bookSelector(state);
  const section = selectedSectionSelector(state);
  const assessmentId = selectedSectionAssessmentId(state);
  const assessmentsApiUrl = assessmentsApiUrlSelector(state);

  if (
    !book || !section || !assessmentId || !assessmentsApiUrl
    || !userSelector(state)
    || practiceLaunchSelector(state).status !== 'loading'
  ) { return; }

  try {
    const { launchUrl } = await services.assessmentsClient.launchEmbed(assessmentsApiUrl, {
      assessmentId,
      bookId: book.id,
      // practice is never graded, so students can keep retrying
      options: { unlimited_attempts: true },
      platform: practiceLaunchPlatform,
      registrationScope: book.id,
    });
    services.dispatch(receivePracticeLaunch({ launchUrl, sectionId: section.id }));
  } catch (error) {
    Sentry.captureException(error);
    services.dispatch(receivePracticeLaunchError({ sectionId: section.id }));
  }
};
