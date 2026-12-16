import { ActionHookBody } from '../../types';
import { actionHook } from '../../utils';
import { receiveLoggedOut, receiveSessionExpired, receiveUnauthenticated } from '../actions';
import { user } from '../selectors';

/*
 * A launch token is a session's only credential, so a launch session can't be logged out and log in again:
 * its session expired. Other sessions are logged out, so they can log in again.
 */
export const receiveUnauthenticatedHookBody: ActionHookBody<typeof receiveUnauthenticated> = (services) => () => {
  if (user(services.getState())?.source === 'launch') {
    services.dispatch(receiveSessionExpired());
  } else {
    services.dispatch(receiveLoggedOut());
  }
};

export default actionHook(receiveUnauthenticated, receiveUnauthenticatedHookBody);
