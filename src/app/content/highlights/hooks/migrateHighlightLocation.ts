import Sentry from '../../../../helpers/Sentry';
import { ActionHookBody } from '../../../types';
import { actionHook } from '../../../utils';
import { migrateHighlightLocation } from '../actions';

export const hookBody: ActionHookBody<typeof migrateHighlightLocation> =
  ({highlightClient}) => async({payload}) => {
    try {
      await highlightClient.updateHighlight({
        highlight: {locationStrategies: payload.locationStrategies},
        id: payload.id,
      });
    } catch (error) {
      // The highlight keeps its older location, and the next page load tries again.
      Sentry.captureException(error, 'warning');
    }
  };

export default actionHook(migrateHighlightLocation, hookBody);
