import { createSelector } from 'reselect';
import { UnauthenticatedError } from './applicationErrors';
import * as parentSelectors from '../selectors';

export const localState = createSelector(
  parentSelectors.localState,
  (parentState) => parentState.errors
);

export const getMessageIdStack = createSelector(
  localState,
  (state) => state.sentryMessageIdStack
);

export const code = createSelector(
  localState,
  (state) => state.code
);

// recorded when a session that can't log in again (see makeCatchError) loses its credentials
export const sessionExpired = createSelector(
  localState,
  (state) => state.error instanceof UnauthenticatedError
);

export const showErrorDialog = createSelector(
  localState,
  (state) => state.showDialog
);
