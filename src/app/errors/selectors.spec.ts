import { AppState } from '../types';
import { UnauthenticatedError } from './applicationErrors';
import { initialState } from './reducer';
import * as selectors from './selectors';

describe('localState', () => {
  it('returns errors state', () => {
    const rootState = {errors: initialState} as AppState;
    expect(selectors.localState(rootState)).toEqual(initialState);
  });
});

describe('sessionExpired', () => {
  it('is true when the recorded error is an UnauthenticatedError', () => {
    expect(selectors.sessionExpired({errors: {...initialState, error: new UnauthenticatedError()}} as AppState))
      .toBe(true);
    expect(selectors.sessionExpired({errors: {...initialState, error: new Error()}} as AppState)).toBe(false);
    expect(selectors.sessionExpired({errors: initialState} as AppState)).toBe(false);
  });
});

describe('code', () => {
  it('returns code', () => {
    const rootState = {errors: {
      ...initialState,
      code: 404,
    }} as AppState;

    expect(selectors.code(rootState)).toEqual(404);
  });
});
