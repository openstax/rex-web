import { createStandardAction } from 'typesafe-actions';
import { User } from './types';

export const receiveUser = createStandardAction('Auth/receiveUser')<User>();
export const receiveLoggedOut = createStandardAction('Auth/receiveLoggedOut')();
// the session's credentials stopped working; the auth hooks decide what that means for the session
export const receiveUnauthenticated = createStandardAction('Auth/receiveUnauthenticated')();
// a launch token session's credentials stopped working, and it has no way to log in again
export const receiveSessionExpired = createStandardAction('Auth/receiveSessionExpired')();
