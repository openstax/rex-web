import React from 'react';
import renderer from 'react-test-renderer';
import createTestStore from '../../../test/createTestStore';
import TestContainer from '../../../test/TestContainer';
import { setHead } from '../../head/actions';
import { initialState as headInitialState } from '../../head/reducer';
import { title } from '../../head/selectors';
import { Store } from '../../types';
import { receiveSessionExpired } from '../actions';
import SessionExpiredGate from './SessionExpired';

describe('SessionExpiredGate', () => {
  let store: Store;

  const render = () => {
    let component: renderer.ReactTestRenderer | undefined;
    renderer.act(() => {
      component = renderer.create(<TestContainer store={store}>
        <SessionExpiredGate><div>the app</div></SessionExpiredGate>
      </TestContainer>, { createNodeMock: (element) => element.type === 'main'
        ? { querySelector: () => heading }
        : null,
      });
    });
    return component!;
  };
  const heading = { focus: jest.fn() };

  beforeEach(() => {
    store = createTestStore();
    heading.focus.mockClear();
  });

  it('renders the app while the session is fine', () => {
    const component = render();

    expect(JSON.stringify(component.toJSON())).toContain('the app');
    expect(component.root.findAllByType('main')).toHaveLength(0);
  });

  it('replaces the app once the session expired, names the page, and moves focus to it', () => {
    store.dispatch(receiveSessionExpired());

    const component = render();
    const rendered = JSON.stringify(component.toJSON());

    expect(rendered).toContain('Your session has expired.');
    expect(rendered).not.toContain('the app');
    expect(component.root.findByType('h1').props.tabIndex).toBe(-1);
    expect(title(store.getState())).toBe('OpenStax - Your session has expired.');
    expect(heading.focus).toHaveBeenCalled();
  });

  it('names the page again when a route sets another head behind it', () => {
    store.dispatch(receiveSessionExpired());
    render();

    renderer.act(() => {
      store.dispatch(setHead({ ...headInitialState, title: 'a book page' }));
    });

    expect(title(store.getState())).toBe('OpenStax - Your session has expired.');
  });
});
