import { makeToastMessageError } from '../helpers/applicationMessageError';
import PromiseCollector from '../helpers/PromiseCollector';
import Sentry from '../helpers/Sentry';
import createTestStore from '../test/createTestStore';
import { book } from '../test/mocks/archiveLoader';
import { mockCmsBook } from '../test/mocks/osWebLoader';
import * as actions from './content/actions';
import * as selectors from './content/selectors';
import { formatBookData } from './content/utils';
import { receiveLoggedOut, receiveUser } from './auth/actions';
import { recordError, showErrorDialog } from './errors/actions';
import { notFound } from './errors/routes';
import { replace } from './navigation/actions';
import * as selectNavigation from './navigation/selectors';
import { addToast } from './notifications/actions';
import { AppServices, AppState, MiddlewareAPI, Store } from './types';
import * as utils from './utils';
import { ArchiveBookMissingError, BookNotFoundError, UnauthenticatedError } from './errors/applicationErrors';
import { assertDocument } from './utils';

jest.mock('../helpers/Sentry');

describe('checkActionType', () => {
  it('matches action matching creator', () => {
    const action = actions.openToc();
    expect(utils.checkActionType(actions.openToc)(action)).toBe(true);
  });

  it('doesn\'t match action not matching creator', () => {
    const action = actions.closeToc();
    expect(utils.checkActionType(actions.openToc)(action)).toBe(false);
  });
});

describe('actionHook', () => {
  it('binds state helpers', () => {
    const helperSpy = jest.fn();
    const helpers = ({
      dispatch: () => undefined,
      getState: () => ({} as AppState),
    } as any) as MiddlewareAPI & AppServices;
    const middleware = utils.actionHook(actions.openToc, helperSpy);

    middleware(helpers)(helpers);

    expect(helperSpy).toHaveBeenCalledWith(helpers);
  });

  it('hooks into requested action', () => {
    const hookSpy = jest.fn();
    const helpers = ({
      dispatch: () => undefined,
      getState: () => ({} as AppState),
    } as any) as MiddlewareAPI & AppServices;
    const middleware = utils.actionHook(actions.openToc, () => hookSpy);

    middleware(helpers)(helpers)((action) => action)(actions.openToc());

    expect(hookSpy).toHaveBeenCalled();
  });

  it('doens\'t hook into other actions', () => {
    const hookSpy = jest.fn();
    const helpers = ({
      dispatch: () => undefined,
      getState: () => ({} as AppState),
    } as any) as MiddlewareAPI & AppServices;
    const middleware = utils.actionHook(actions.openToc, () => hookSpy);

    middleware(helpers)(helpers)((action) => action)(actions.closeToc());

    expect(hookSpy).not.toHaveBeenCalled();
  });

  it('adds promise to collector', () => {
    const helpers = ({
      dispatch: () => undefined,
      getState: () => ({} as AppState),
      promiseCollector: new PromiseCollector(),
    } as any) as MiddlewareAPI & AppServices;

    const middleware = utils.actionHook(actions.openToc, () => () =>
      Promise.resolve()
    );

    middleware(helpers)(helpers)((action) => action)(actions.openToc());

    expect(helpers.promiseCollector.promises.length).toBe(1);
  });

  it('catches and logs errors', () => {
    const hookSpy = jest.fn(() => { throw new Error(`an error`); });
    const helpers = ({
      dispatch: () => undefined,
      getState: () => ({} as AppState),
    } as any) as MiddlewareAPI & AppServices;
    const middleware = utils.actionHook(actions.openToc, () => hookSpy);
    middleware(helpers)(helpers)((action) => action)(actions.openToc());

    expect(Sentry.captureException).toHaveBeenCalled();
    expect(hookSpy).toHaveBeenCalled();
    jest.resetAllMocks();
  });

  describe('UnauthenticatedError', () => {
    const runHook = async(store: Store) => {
      const error = new UnauthenticatedError('asd');
      const helpers = ({
        dispatch: jest.fn(store.dispatch),
        getState: store.getState,
        promiseCollector: new PromiseCollector(),
      } as any) as MiddlewareAPI & AppServices;
      const middleware = utils.actionHook(actions.openToc, () => async() => Promise.reject(error));
      middleware(helpers)(helpers)((action) => action)(actions.openToc());
      await helpers.promiseCollector.calm().catch(() => null);
      return { dispatch: helpers.dispatch, error };
    };

    it('logs out a session that can log in again, without logging the error', async() => {
      const store = createTestStore();
      store.dispatch(receiveUser({
        firstName: 'test', isNotGdprLocation: true, lastName: 'test', source: 'accounts', uuid: 'uuid',
      }));

      const { dispatch } = await runHook(store);

      expect(dispatch).toHaveBeenCalledWith(receiveLoggedOut());
      expect(store.getState().auth.user).toBeUndefined();
      expect(Sentry.captureException).not.toHaveBeenCalled();
      jest.resetAllMocks();
    });

    it('records the error for a launch token session, which can\'t log in again', async() => {
      const store = createTestStore();
      store.dispatch(receiveUser({ source: 'launch', uuid: 'uuid' }));

      const { dispatch, error } = await runHook(store);

      expect(dispatch).toHaveBeenCalledWith(recordError(error));
      expect(dispatch).not.toHaveBeenCalledWith(receiveLoggedOut());
      expect(dispatch).not.toHaveBeenCalledWith(showErrorDialog());
      expect(Sentry.captureException).not.toHaveBeenCalled();
      jest.resetAllMocks();
    });
  });

  it('handle error if it is instace of BookNotFoundError', async() => {
    const hookSpy = jest.fn(async() => Promise.reject(new BookNotFoundError('asd')));
    const mockReplace = jest.fn();
    Object.defineProperty(utils.assertWindow(), 'location', {
      value: { replace: mockReplace },
    });
    jest.spyOn(selectNavigation, 'pathname')
      .mockReturnValue('url');
    jest.spyOn(selectNavigation, 'params')
      .mockReturnValue(undefined);
    const helpers = ({
      dispatch: jest.fn(),
      getState: () => ({} as AppState),
      promiseCollector: new PromiseCollector(),
    } as any) as MiddlewareAPI & AppServices;

    const middleware = utils.actionHook(actions.openToc, () => hookSpy);
    middleware(helpers)(helpers)((action) => action)(actions.openToc());

    await new Promise((resolve) => setImmediate(resolve)); // clear promise queue

    expect(hookSpy).toHaveBeenCalled();
    expect(Sentry.captureException).toHaveBeenCalled();
    expect(helpers.dispatch).toHaveBeenCalledWith(replace({
      params: {url: 'url'},
      route: notFound,
      state: {},
    }));
    jest.resetAllMocks();
  });

  it('keeps the portal when handling BookNotFoundError in a portal', async() => {
    const hookSpy = jest.fn(async() => Promise.reject(new BookNotFoundError('asd')));
    Object.defineProperty(utils.assertWindow(), 'location', {
      value: { replace: jest.fn() },
    });
    jest.spyOn(selectNavigation, 'pathname')
      .mockReturnValue('url');
    jest.spyOn(selectNavigation, 'params')
      .mockReturnValue({ portalName: 'my-portal' } as ReturnType<typeof selectNavigation.params>);
    const helpers = ({
      dispatch: jest.fn(),
      getState: () => ({} as AppState),
      promiseCollector: new PromiseCollector(),
    } as any) as MiddlewareAPI & AppServices;

    const middleware = utils.actionHook(actions.openToc, () => hookSpy);
    middleware(helpers)(helpers)((action) => action)(actions.openToc());

    await new Promise((resolve) => setImmediate(resolve)); // clear promise queue

    expect(helpers.dispatch).toHaveBeenCalledWith(replace({
      params: {url: 'url', portalName: 'my-portal'},
      route: notFound,
      state: {},
    }));
    jest.resetAllMocks();
  });

  it('handle error if it is instance of ToastMesssageError', async() => {
    const hookSpy = jest.fn(async() => Promise.reject(
      new (makeToastMessageError('some-key'))({ destination: 'myHighlights', shouldAutoDismiss: true })
    ));
    const helpers = ({
      dispatch: jest.fn(),
      getState: () => ({} as AppState),
      promiseCollector: new PromiseCollector(),
    } as any) as MiddlewareAPI & AppServices;

    const dispatch = jest.spyOn(helpers, 'dispatch');
    jest.spyOn(global.Date, 'now').mockReturnValue(1);
    const spySentry = jest.spyOn(Sentry, 'captureException').mockReturnValue('first-error');

    const middleware = utils.actionHook(actions.openToc, () => hookSpy);
    middleware(helpers)(helpers)((action) => action)(actions.openToc());

    await new Promise((resolve) => setImmediate(resolve));

    expect(spySentry).toHaveBeenCalled();
    expect(hookSpy).toHaveBeenCalled();
    expect(dispatch).toHaveBeenCalledWith(
      addToast('some-key', { destination: 'myHighlights', shouldAutoDismiss: true, errorId: 'first-error' }));
    jest.resetAllMocks();
  });

  it('rethrows error if it is an instance of ArchiveBookMissingError', async() => {
    const hookSpy = jest.fn(async() => Promise.reject(new ArchiveBookMissingError('404')));
    const helpers = ({
      dispatch: () => undefined,
      getState: () => ({} as AppState),
      promiseCollector: new PromiseCollector(),
    } as any) as MiddlewareAPI & AppServices;
    expect(hookSpy).rejects.toThrowError();

    const middleware = utils.actionHook(actions.openToc, () => hookSpy);
    middleware(helpers)(helpers)((action) => action)(actions.openToc());

    await new Promise((resolve) => setImmediate(resolve));

    expect(hookSpy).rejects.toThrowError();
    expect(Sentry.captureException).not.toHaveBeenCalled();
    expect(hookSpy).toHaveBeenCalled();

    jest.resetAllMocks();
  });
});

describe('assertDefined', () => {
  it('returns value', () => {
    expect(utils.assertDefined('foo', 'error')).toBe('foo');
  });

  it('throws on undefined', () => {
    expect(() =>
      utils.assertDefined(undefined, 'error')
    ).toThrowErrorMatchingInlineSnapshot(`"error"`);
  });
});

describe('assertNotNull', () => {
  it('returns value', () => {
    expect(utils.assertNotNull('foo', 'error')).toBe('foo');
  });

  it('throws on null', () => {
    expect(() =>
      utils.assertNotNull(null, 'error')
    ).toThrowErrorMatchingInlineSnapshot(`"error"`);
  });
});

describe('assertString', () => {
  it('returns value', () => {
    expect(utils.assertString('foo', 'error')).toBe('foo');
  });

  it('throws when not a string', () => {
    expect(() =>
      utils.assertString(123, 'error')
    ).toThrowErrorMatchingInlineSnapshot(`"error"`);
  });
});

describe('assertObject', () => {
  it('returns value', () => {
    const obj = {test: true};
    expect(utils.assertObject(obj, 'error')).toBe(obj);
  });

  it('throws when not an object', () => {
    expect(() =>
      utils.assertObject('foo', 'error')
    ).toThrowErrorMatchingInlineSnapshot(`"error"`);
  });
});

describe('assertDocument', () => {
  it('returns value', () => {
    expect(utils.assertDocument()).toBe(document);
    expect(utils.assertDocument()).toBeTruthy();
  });

  describe('outside the browser', () => {
    const documentBackup = document;

    beforeEach(() => {
      delete (global as any).document;
    });

    afterEach(() => {
      (global as any).document = documentBackup;
    });

    it('throws', () => {
      expect(() => utils.assertDocument()).toThrowErrorMatchingInlineSnapshot(
        `"BUG: Document is undefined"`
      );
    });
  });
});

describe('assertDocumentElement', () => {
  it('returns value', () => {
    expect(utils.assertDocumentElement()).toBe(utils.assertDocument().documentElement);
    expect(utils.assertDocumentElement()).toBeTruthy();
  });

  describe('with a non-html document', () => {
    let mock: jest.SpyInstance;

    beforeEach(() => {
      mock = jest.spyOn(utils.assertDocument(), 'documentElement', 'get');
      mock.mockImplementation(() => {
        return null;
      });
    });

    afterEach(() => {
      if (mock) {
        mock.mockRestore();
      }
    });

    it('throws', () => {
      expect(() => utils.assertDocumentElement()).toThrowErrorMatchingInlineSnapshot(
        `"BUG: Document Element is null"`
      );
    });
  });
});

describe('mergeRefs', () => {
  it('merges refs', () => {
    const functionRef = jest.fn();
    const refObj = {current: undefined};
    const ref = 'foobar';

    utils.mergeRefs(functionRef, refObj)(ref);

    expect(refObj.current).toBe(ref);
    expect(functionRef).toHaveBeenCalledWith(ref);
  });
});

describe('remsToPx', () => {

  it('converts based on body font size', () => {
    assertDocument().documentElement!.style.fontSize = '14px';
    expect(utils.remsToPx(1)).toEqual(14);
  });

  describe('outside of browser', () => {
    const documentBack = document;
    const windowBack = window;

    beforeEach(() => {
      delete (global as any).document;
      delete (global as any).window;
    });

    afterEach(() => {
      (global as any).document = documentBack;
      (global as any).window = windowBack;
    });

    it('uses base rem size of 10', () => {
      expect(utils.remsToPx(1)).toEqual(10);
    });
  });
});

describe('referringHostName', () => {
  const window = Object.create(null);

  describe('when rex is not embedded in an iframe', () => {
    beforeEach(() => {
      window.location = { href: 'foo'};
      window.parent = { location: window.location };
    });

    it('it returns the host name of not embedded', async() => {
      const hostName = utils.referringHostName(window);
      expect(hostName).toBe('not embedded');
    });
  });

  describe('when embedded you get the host name', () => {
    beforeEach(() => {
      window.document = { referrer: 'http://somewhereelse.com'};
      window.location = { href: 'foo'};
      window.parent = { location: {href: 'foox'} };
    });

    it('returns the correct hostname', async() => {
      const hostName = utils.referringHostName(window);
      expect(hostName).toBe('somewhereelse.com');
    });
  });

  describe('when host is unknown', () => {
    beforeEach(() => {
      window.document = { referrer: undefined };
      window.location = { href: 'foo'};
      window.parent = { location: {href: 'foox'} };
    });

    it('returns unknown', async() => {
      const hostName = utils.referringHostName(window);
      expect(hostName).toBe('unknown');
    });
  });
});

describe('getAllRegexMatches', () => {
  it('works with no matches', () => {
    const matcher = utils.getAllRegexMatches(/asdf/g);
    expect(matcher('qewr').length).toBe(0);
  });

  it('match with no groups', () => {
    const matcher = utils.getAllRegexMatches(/asdf/g);
    expect(matcher('asdf')[0][0]).toBe('asdf');
  });

  it('match with groups', () => {
    const matcher = utils.getAllRegexMatches(/(as)df/g);
    expect(matcher('asdf')[0][0]).toBe('asdf');
    expect(matcher('asdf')[0][1]).toBe('as');
  });

  it('match with multiple matches and groups', () => {
    const matcher = utils.getAllRegexMatches(/(as)df/g);
    expect(matcher('asdf asdf')[0][0]).toBe('asdf');
    expect(matcher('asdf asdf')[0][1]).toBe('as');
    expect(matcher('asdf asdf')[1][0]).toBe('asdf');
    expect(matcher('asdf asdf')[1][1]).toBe('as');
  });

  it('throws when global flag not passed' , () => {
    expect(() => utils.getAllRegexMatches(/asdf/)).toThrow();
  });
});

describe('merge', () => {
  it('merges things', () => {
    expect(utils.merge({asdf: 'asdf'}, {qwer: 'qwer'})).toEqual({asdf: 'asdf', qwer: 'qwer'});
  });

  it('merges arrays', () => {
    expect(utils.merge({asdf: [1]}, {asdf: [2]})).toEqual({asdf: [1, 2]});
  });

  it('maintains object references when possible', () => {
    const thing1 = {subobject: {}, asdf: 'asdf'};
    const thing2 = {qwer: 'qwer'};
    const merged = utils.merge(thing1, thing2);

    expect(thing1.subobject).toBe(merged.subobject);
  });

  it('doesn\'t modify refernces when merging', () => {
    const thing1 = {subobject: {qwer: 'qwer'}, asdf: 'asdf'};
    const thing2 = {subobject: {asdf: 'asdf'}};
    const merged = utils.merge(thing1, thing2);

    expect(thing1.subobject).not.toBe(merged.subobject);
    expect(merged).toEqual({
      asdf: 'asdf',
      subobject: {
        asdf: 'asdf',
        qwer: 'qwer',
      },
    });
  });

  it('last arg wins for non-plain objects', () => {
    const thing1 = {asdf: 'asdf'};
    const thing2 = {asdf: 'qwer'};
    const merged = utils.merge(thing1, thing2);

    expect(merged.asdf).toBe(thing2.asdf);
    expect(merged.asdf).toEqual('qwer');
  });
});

describe('preventDefault', () => {
  it('does it', () => {
    const event = {preventDefault: jest.fn()} as any;
    utils.preventDefault(event);
    expect(event.preventDefault).toHaveBeenCalled();
  });
});

describe('shallowEqual', () => {
  describe('eveluates to true', () => {
    it('for the same object', () => {
      const obj = {};
      expect(utils.shallowEqual(obj, obj)).toBe(true);
    });

    it('for objects with primitive values', () => {
      const objA = {prop1: 1, prop2: 'string', prop3: null, prop4: false, prop5: undefined};
      const objB = {...objA};
      expect(utils.shallowEqual(objA, objB)).toBe(true);
    });

    it('for object with the same references as their properties', () => {
      const nested = {prop: 1};

      const objA = {propA: false, propB: nested};
      const objB = {propA: false, propB: nested};

      expect(utils.shallowEqual(objA, objB)).toBe(true);
    });

    it('for objects with properties in different order', () => {
      const objA = {propA: 1, propB: 'string'};
      const objB = {propB: 'string', propA: 1};

      expect(utils.shallowEqual(objA, objB)).toBe(true);
    });
  });

  describe('evaluates to false', () => {
    it('for objects with missing keys', () => {
      const objA = {propA: 1, propB: 'string'};
      const objB = {propA: 1};

      expect(utils.shallowEqual(objA, objB)).toBe(false);
      expect(utils.shallowEqual(objB, objA)).toBe(false);
    });

    it('for objects with different top level values', () => {
      const objA = {propA: 1, propB: 'string'};
      const objB = {propA: 1, propB: 'another string'};

      expect(utils.shallowEqual(objA, objB)).toBe(false);
    });

    it('for objects with different property references', () => {
      const objA = {propA: 1, propB: {}};
      const objB = {propA: 1, propB: {}};

      expect(utils.shallowEqual(objA, objB)).toBe(false);
    });
  });
});

describe('memoizeStateToProps', () => {
  const customStateToProps = (state: AppState) => ({
    book: selectors.book(state),
    page: selectors.page(state),
  });

  let store: Store;

  beforeEach(() => {
    store = createTestStore();
  });

  it('memoizes custom state mapping functions', () => {
    const memoized = utils.memoizeStateToProps(customStateToProps);

    const mapStateToPropsWithMemoization = (state: AppState) => ({
      bookAndPage: customStateToProps(state),
      memoizedBookAndPage: memoized(state),
      tocOpen: selectors.tocOpen(state),
    });

    const stateA = mapStateToPropsWithMemoization(store.getState());
    const stateB = mapStateToPropsWithMemoization(store.getState());

    expect(stateA.bookAndPage).not.toBe(stateB.bookAndPage);
    expect(stateA.memoizedBookAndPage).toBe(stateB.memoizedBookAndPage);
  });

  it('return new values after state changes', () => {
    const memoized = utils.memoizeStateToProps(customStateToProps);

    const mapStateToProps = (state: AppState) => ({
      bookAndPage: memoized(state),
    });
    const stateA = mapStateToProps(store.getState());

    store.dispatch(actions.receiveBook(formatBookData(book, mockCmsBook)));
    const stateB = mapStateToProps(store.getState());

    expect(stateA.bookAndPage).not.toBe(stateB.bookAndPage);
  });
});

describe('isNetworkError', () => {
  it('should return true for network errors', () => {
    const networkError = new TypeError('Failed to fetch');
    expect(utils.isNetworkError(networkError)).toBe(true);
  });

  it('should return false for non-network errors', () => {
    const otherError = new Error('Some other error');
    expect(utils.isNetworkError(otherError)).toBe(false);
  });

  it('should return false for network errors with a different message', () => {
    const differentNetworkError = new TypeError('Some other type error');
    expect(utils.isNetworkError(differentNetworkError)).toBe(false);
  });
});
