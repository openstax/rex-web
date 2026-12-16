import createTestServices from '../../../test/createTestServices';
import createTestStore from '../../../test/createTestStore';
import { MiddlewareAPI } from '../../types';
import { receiveLoggedOut, receiveSessionExpired, receiveUnauthenticated, receiveUser } from '../actions';
import { sessionExpired, user } from '../selectors';
import { receiveUnauthenticatedHookBody } from './receiveUnauthenticated';

describe('receiveUnauthenticated', () => {
  const setup = () => {
    const store = createTestStore();
    const helpers = {
      ...createTestServices(),
      dispatch: jest.fn(store.dispatch),
      getState: store.getState,
    } as ReturnType<typeof createTestServices> & MiddlewareAPI;
    return { helpers, store };
  };

  it('expires a launch token session, which can\'t log in again', () => {
    const { helpers, store } = setup();
    store.dispatch(receiveUser({ source: 'launch', uuid: 'uuid' }));

    receiveUnauthenticatedHookBody(helpers)(receiveUnauthenticated());

    expect(helpers.dispatch).toHaveBeenCalledWith(receiveSessionExpired());
    expect(sessionExpired(store.getState())).toBe(true);
    expect(user(store.getState())).toBeDefined();
  });

  it('logs out other sessions, so they can log in again', () => {
    const { helpers, store } = setup();
    store.dispatch(receiveUser({
      firstName: 'test', isNotGdprLocation: true, lastName: 'test', source: 'accounts', uuid: 'uuid',
    }));

    receiveUnauthenticatedHookBody(helpers)(receiveUnauthenticated());

    expect(helpers.dispatch).toHaveBeenCalledWith(receiveLoggedOut());
    expect(sessionExpired(store.getState())).toBe(false);
    expect(user(store.getState())).toBeUndefined();
  });
});
