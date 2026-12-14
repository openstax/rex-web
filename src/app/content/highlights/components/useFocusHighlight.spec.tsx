import type { HTMLElement } from '@openstax/types/lib.dom';
import { Highlight } from '@openstax/highlighter';
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { assertDocument } from '../../../utils';
import { useFocusHighlight } from './useFocusHighlight';

describe('useFocusHighlight', () => {
  let showCard: jest.Mock;
  let container: HTMLElement;
  let highlightElement: HTMLElement;
  let highlights: Highlight[];

  const TestComponent = ({
    highlightsList,
    callback,
  }: {
    highlightsList: Highlight[];
    callback: (id: string) => void;
  }) => {
    useFocusHighlight(callback, highlightsList);
    return (
      <div>
        <div tabIndex={0} id='outside'>Outside</div>
        <mark id='highlight' tabIndex={0}>
          <span id='highlight-span' tabIndex={0}>Highlight text</span>
        </mark>
      </div>
    );
  };

  beforeEach(() => {
    showCard = jest.fn();
    container = assertDocument().createElement('div');
    assertDocument().body.appendChild(container);

    // Initial mount to access <span>
    act(() => {
      ReactDOM.render(
        <TestComponent highlightsList={[]} callback={showCard} />,
        container
      );
    });

    highlightElement = container.querySelector('#highlight-span')!;
    highlights = [{ id: 'h1', elements: [highlightElement] } as any as Highlight];

    // Re-mount with highlights
    act(() => {
      ReactDOM.render(
        <TestComponent highlightsList={highlights} callback={showCard} />,
        container
      );
    });
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
    showCard.mockReset();
    jest.clearAllMocks();
  });

  it('calls showCard on focusin of highlight span', () => {
    const span = container.querySelector('#highlight-span')!;
    span.dispatchEvent(new Event('focusin', { bubbles: true }));
    expect(showCard).toHaveBeenCalledWith('h1');
  });

  it('calls showCard on click on mark', () => {
    const mark = container.querySelector('#highlight')!;
    mark.dispatchEvent(new Event('click', { bubbles: true }));
    expect(showCard).toHaveBeenCalledWith('h1');
  });

  it('does not call showCard when clicking outside', () => {
    const outside = container.querySelector('#outside')!;
    outside.dispatchEvent(new Event('click', { bubbles: true }));
    expect(showCard).not.toHaveBeenCalled();
  });

  it('does not call showCard when focusing outside', () => {
    const outside = container.querySelector('#outside')!;
    outside.dispatchEvent(new Event('focusin', { bubbles: true }));
    expect(showCard).not.toHaveBeenCalled();
  });

  it('does not call showCard if event.target is not an element', () => {
    const document = assertDocument();
    const fakeEvent = new Event('click');
    Object.defineProperty(fakeEvent, 'target', { value: null });
    document.dispatchEvent(fakeEvent);
    expect(showCard).not.toHaveBeenCalled();
  });
});
