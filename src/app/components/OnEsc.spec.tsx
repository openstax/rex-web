import { HTMLElement } from '@openstax/types/lib.dom';
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { onEscCallbacks, useOnEsc } from '../reactUtils';
import { dispatchKeyDownEvent, renderToDom } from '../../test/reactutils';
import TestContainer from '../../test/TestContainer';
import { assertDocument } from '../utils';
import OnEsc from './OnEsc';

describe('OnEsc', () => {
  it('doesn\'t throw when it runs without any registered callbacks', () => {
    const { node, unmount } = renderToDom(<TestContainer>
      <OnEsc />
    </TestContainer>);

    expect(() => dispatchKeyDownEvent({element: node, key: 'Escape'})).not.toThrow();
    unmount();
  });
});

describe('useOnEsc with OnEsc', () => {
  // The inline arrow passed to useOnEsc is a new function on every render, as in most callers.
  const Layer = ({ isEnabled = true, onEsc }: { isEnabled?: boolean, onEsc: () => void }) => {
    useOnEsc(isEnabled, () => onEsc());
    return null;
  };

  let containers: HTMLElement[];
  const mount = (element: React.ReactElement) => {
    const container = assertDocument().createElement('div');
    containers.push(container);
    return {
      render: (next: React.ReactElement = element) => act(() => { ReactDOM.render(next, container); }),
    };
  };
  const pressEscape = () => act(() => { dispatchKeyDownEvent({ key: 'Escape' }); });

  beforeEach(() => {
    containers = [];
    mount(<OnEsc />).render();
  });

  afterEach(() => {
    containers.forEach((container) => ReactDOM.unmountComponentAtNode(container));
    onEscCallbacks.length = 0;
  });

  it('runs the handler that was enabled last, even if an earlier one re-renders', () => {
    const dialog = jest.fn();
    const card = jest.fn();
    const cardLayer = mount(<Layer onEsc={card} />);
    cardLayer.render();
    mount(<Layer onEsc={dialog} />).render();

    cardLayer.render(<Layer onEsc={card} />);
    pressEscape();

    expect(dialog).toHaveBeenCalledTimes(1);
    expect(card).not.toHaveBeenCalled();
  });

  it('runs the latest callback it was given', () => {
    const first = jest.fn();
    const second = jest.fn();
    const layer = mount(<Layer onEsc={first} />);
    layer.render();
    layer.render(<Layer onEsc={second} />);
    pressEscape();

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('registers once while enabled, however often it re-renders', () => {
    const layer = mount(<Layer onEsc={jest.fn()} />);
    layer.render();
    layer.render(<Layer onEsc={jest.fn()} />);
    layer.render(<Layer onEsc={jest.fn()} />);

    expect(onEscCallbacks.length).toBe(1);
  });

  it('keeps running the top handler for each Escape while it stays enabled', () => {
    const onEsc = jest.fn();
    mount(<Layer onEsc={onEsc} />).render();
    pressEscape();
    pressEscape();

    expect(onEsc).toHaveBeenCalledTimes(2);
  });

  it('passes Escape on to the next handler once the top one is disabled', () => {
    const lower = jest.fn();
    const upper = jest.fn();
    mount(<Layer onEsc={lower} />).render();
    const upperLayer = mount(<Layer onEsc={upper} />);
    upperLayer.render();
    upperLayer.render(<Layer isEnabled={false} onEsc={upper} />);
    pressEscape();

    expect(upper).not.toHaveBeenCalled();
    expect(lower).toHaveBeenCalledTimes(1);
  });

  it('does not register a disabled handler, and enabling it puts it on top', () => {
    const lower = jest.fn();
    const upper = jest.fn();
    const upperLayer = mount(<Layer isEnabled={false} onEsc={upper} />);
    upperLayer.render();
    mount(<Layer onEsc={lower} />).render();
    upperLayer.render(<Layer onEsc={upper} />);
    pressEscape();

    expect(upper).toHaveBeenCalledTimes(1);
    expect(lower).not.toHaveBeenCalled();
  });
});
