import { ServiceWorkerRegistration } from '@openstax/types/lib.dom';
import { History } from 'history';
import { IntlShape } from 'react-intl';
import {
  Dispatch as ReduxDispatch,
  Middleware as ReduxMiddleware,
  MiddlewareAPI as ReduxMiddlewareAPI,
  Store as ReduxStore,
} from 'redux';
import { ActionType } from 'typesafe-actions';
import { actions } from '.';
import config from '../config';
import createArchiveLoader from '../gateways/createArchiveLoader';
import createAssessmentsClient from '../gateways/createAssessmentsClient';
import createBookConfigLoader from '../gateways/createBookConfigLoader';
import createHighlightClient from '../gateways/createHighlightClient';
import createOSWebLoader from '../gateways/createOSWebLoader';
import createSearchClient from '../gateways/createSearchClient';
import createUserLoader from '../gateways/createUserLoader';
import createImageCDNUtils from '../gateways/createImageCDNUtils';
import analytics from '../helpers/analytics';
import FontCollector from '../helpers/FontCollector';
import PromiseCollector from '../helpers/PromiseCollector';
import type { SessionCredential } from './auth/credentials';
import { State as authState } from './auth/types';
import { State as contentState } from './content/types';
import { State as environmentConfigsState } from './environmentConfigs/types';
import { State as errorsState } from './errors/types';
import { State as featureFlagsState } from './featureFlags/types';
import { State as headState } from './head/types';
import { State as navigationState } from './navigation/types';
import { State as notificationState } from './notifications/types';
import { RouterService } from './navigation/routerService';

export interface AppState {
  content: contentState;
  environmentConfigs: environmentConfigsState;
  errors: errorsState;
  featureFlags: featureFlagsState;
  head: headState;
  auth: authState;
  navigation: navigationState;
  notifications: notificationState;
}

export interface AppServices {
  analytics: typeof analytics;
  archiveLoader: ReturnType<typeof createArchiveLoader>;
  assessmentsClient: ReturnType<typeof createAssessmentsClient>;
  router: RouterService;
  config: typeof config;
  fontCollector: FontCollector;
  highlightClient: ReturnType<typeof createHighlightClient>;
  history: History;
  intl: {current: IntlShape | null};
  osWebLoader: ReturnType<typeof createOSWebLoader>;
  prerenderedContent?: string;
  promiseCollector: PromiseCollector;
  searchClient: ReturnType<typeof createSearchClient>;
  sessionCredential: SessionCredential;
  serviceWorker?: ServiceWorkerRegistration;
  userLoader: ReturnType<typeof createUserLoader>;
  bookConfigLoader: ReturnType<typeof createBookConfigLoader>;
  imageCDNUtils: ReturnType<typeof createImageCDNUtils>;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ActionCreator<T extends string = string> = (...args: any[]) => { type: T };
type ActionCreatorMap<T> = { [K in keyof T]: FlattenedActionMap<T[K]> };

type FlattenedActionMap<ActionCreatorOrMap> = ActionCreatorOrMap extends ActionCreator
  ? ActionCreatorOrMap
  : ActionCreatorOrMap extends object
    ? ActionCreatorMap<ActionCreatorOrMap>[keyof ActionCreatorOrMap]
    : never;

export type AnyActionCreator = FlattenedActionMap<typeof actions>;
export type AnyAction = ActionType<typeof actions>;

// bound redux stuff
export type Dispatch = ReduxDispatch<AnyAction>;
export type Middleware = ReduxMiddleware<{}, AppState, Dispatch>;
export type MiddlewareAPI = ReduxMiddlewareAPI<Dispatch, AppState>;
export type Store = ReduxStore<AppState, AnyAction>;

export type Initializer = (helpers: MiddlewareAPI & AppServices) => Promise<unknown>;

export type ActionHookBody<C extends AnyActionCreator> = (helpers: MiddlewareAPI & AppServices) =>
  (action: ReturnType<C>) => Promise<unknown> | void;

// helpers
export type ArgumentTypes<F> = F extends (...args: infer A) => unknown ? A : never;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type FirstArgumentType<F> = F extends (first: infer A, ...args: any[]) => unknown ? A : never;
export type Unpromisify<F> = F extends Promise<infer T> ? T : never;
// https://stackoverflow.com/a/50375286/14809536
export type UnionToIntersection<U> =
  (U extends unknown ? (k: U) => void : never) extends ((k: infer I) => void) ? I : never;
