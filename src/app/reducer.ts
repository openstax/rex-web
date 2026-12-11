import { History } from 'history';
import { combineReducers } from 'redux';
import auth, { initialState as authInitialState } from './auth/reducer';
import content, { initialState as contentInitialState } from './content/reducer';
import environmentConfigs, { initialState as environmentConfigsInitialState } from './environmentConfigs/reducer';
import errors, { initialState as errorsInitialState } from './errors/reducer';
import featureFlags, { initialState as featureFlagsInitialState } from './featureFlags/reducer';
import head, { initialState as headInitialState } from './head/reducer';
import navigation from './navigation/reducer';
import notifications, { initialState as notificationsInitialState } from './notifications/reducer';
import { AnyAction, AppState } from './types';

export const initialState = {
  auth: authInitialState,
  content: contentInitialState,
  environmentConfigs: environmentConfigsInitialState,
  errors: errorsInitialState,
  featureFlags: featureFlagsInitialState,
  head: headInitialState,
  notifications: notificationsInitialState,
};

export default (history: History) => combineReducers<AppState, AnyAction>({
  auth,
  content,
  environmentConfigs,
  errors,
  featureFlags,
  head,
  navigation: navigation(history.location),
  notifications,
});
