import React from 'react';
import renderer from 'react-test-renderer';
import Sentry from '../../../helpers/Sentry';
import createTestStore from '../../../test/createTestStore';
import TestContainer from '../../../test/TestContainer';
import { recordError } from '../actions';
import { UnauthenticatedError } from '../applicationErrors';
import { assertWindow } from '../../utils/browser-assertions';
import ErrorBoundary from './ErrorBoundary';

jest.mock('../../../helpers/Sentry', () => ({
  captureException: jest.fn(),
}));

const Buggy = () => {
  throw new Error('this is a bug');
};

describe('ErrorBoundary', () => {
  let consoleError: jest.SpyInstance;
  let rejectionEvent: CustomEvent;

  beforeEach(() => {
    consoleError = jest
      .spyOn(console, 'error')
      .mockImplementation((msg) => msg);

    rejectionEvent = new CustomEvent('unhandledrejection', { cancelable: true });
    Object.defineProperty(rejectionEvent, 'reason', { value: 'a bug' });
  });

  afterEach(() => {
    consoleError.mockRestore();
  });

  it('matches snapshot', () => {
    jest.spyOn(Date.prototype, 'getFullYear').mockReturnValue(2021);
    const tree = renderer
      .create(<TestContainer>
          <ErrorBoundary><Buggy /></ErrorBoundary>
        </TestContainer>
    );

    expect(tree.toJSON()).toMatchSnapshot();
    expect(consoleError).toHaveBeenCalledWith(
      expect.stringMatching(/error occurred in the <Buggy> component/)
    );
    expect(Sentry.captureException).toHaveBeenCalled();

    tree.unmount();
  });

  it('shows that the session expired when its credentials stop working', () => {
    (Sentry.captureException as jest.Mock).mockClear();
    const store = createTestStore();
    store.dispatch(recordError(new UnauthenticatedError()));

    const tree = renderer.create(<TestContainer store={store}>
      <ErrorBoundary>test</ErrorBoundary>
    </TestContainer>);

    const rendered = JSON.stringify(tree.toJSON());
    expect(rendered).toContain('Your session has expired.');
    expect(rendered).not.toContain('glitch');
    expect(rendered).not.toContain('"test"');
    expect(Sentry.captureException).not.toHaveBeenCalled();

    tree.unmount();
  });

  it('renders its children for other recorded errors', () => {
    const store = createTestStore();
    store.dispatch(recordError(new Error('shown in a dialog')));

    const tree = renderer.create(<TestContainer store={store}>
      <ErrorBoundary>test</ErrorBoundary>
    </TestContainer>);

    expect(tree.toJSON()).toEqual('test');

    tree.unmount();
  });

  it('captures unhandled rejected promises', () => {
    const tree = renderer.create(<TestContainer>
      <ErrorBoundary handlePromiseRejection>test</ErrorBoundary>
    </TestContainer>);

    assertWindow().dispatchEvent(rejectionEvent);
    expect(tree).toMatchSnapshot();
    expect(rejectionEvent.defaultPrevented).toBe(true);
    expect(Sentry.captureException).toHaveBeenCalled();

    tree.unmount();
  });
});
