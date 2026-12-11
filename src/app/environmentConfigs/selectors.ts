import { createSelector } from 'reselect';
import * as parentSelectors from '../selectors';

export const localState = createSelector(
  parentSelectors.localState,
  (parentState) => parentState.environmentConfigs
);

export const assessmentsApiUrl = createSelector(
  localState,
  (state) => state.assessmentsApiUrl
);
