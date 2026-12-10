import type { HTMLElement } from '@openstax/types/lib.dom';
import React from 'react';
import renderer from 'react-test-renderer';
import { assertDocument } from '../utils';
import * as utils from './focusElement';

describe('useDrawFocus', () => {
  it('focuses element on mount', () => {
    const htmlElement = assertDocument().createElement('button');
    const focusSpy = jest.spyOn(htmlElement, 'focus');

    const Component = () => {
      const innerRef = utils.useDrawFocus<HTMLElement>();
      // Set the ref to the element so the hook can focus it
      React.useLayoutEffect(() => {
        (innerRef as any).current = htmlElement;
      }, []);
      return <div />;
    };

    renderer.act(() => {
      renderer.create(<Component />);
    });

    // The hook should have called focus() on the element
    expect(focusSpy).toHaveBeenCalled();
    focusSpy.mockRestore();
  });

  it('returns a ref object', () => {
    const Component = () => {
      const ref = utils.useDrawFocus();
      expect(ref.current).toBeNull();
      return <div />;
    };

    renderer.create(<Component />);
  });
});

describe('useFocusElement', () => {
  it('focuses element when shouldFocus is true', () => {
    const htmlElement = assertDocument().createElement('button');
    const focusSpy = jest.spyOn(htmlElement, 'focus');
    const ref = React.createRef<HTMLElement>();

    const Component = ({ shouldFocus }: { shouldFocus: boolean }) => {
      React.useEffect(() => {
        (ref as any).current = htmlElement;
      }, []);
      utils.useFocusElement(ref, shouldFocus);
      return <div />;
    };

    const tr = renderer.create(<Component shouldFocus={false} />);

    renderer.act(() => {
      tr.update(<Component shouldFocus={true} />);
    });

    expect(focusSpy).toHaveBeenCalled();
    focusSpy.mockRestore();
  });

  it('does not focus when shouldFocus is false', () => {
    const htmlElement = assertDocument().createElement('button');
    const focusSpy = jest.spyOn(htmlElement, 'focus');
    const ref = React.createRef<HTMLElement>();

    const Component = () => {
      React.useEffect(() => {
        (ref as any).current = htmlElement;
      }, []);
      utils.useFocusElement(ref, false);
      return <div />;
    };

    renderer.create(<Component />);

    expect(focusSpy).not.toHaveBeenCalled();
    focusSpy.mockRestore();
  });

  it('does nothing when element is null', () => {
    const ref = React.createRef<HTMLElement>();

    const Component = () => {
      utils.useFocusElement(ref, true);
      return <div />;
    };

    expect(() => {
      renderer.create(<Component />);
    }).not.toThrow();
  });
});
