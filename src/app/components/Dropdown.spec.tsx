import { HTMLElement } from '@openstax/types/lib.dom';
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import renderer from 'react-test-renderer';
import * as useFocusWithin from '../reactUtils/useFocusWithin';
import * as keyboardUtils from '../reactUtils/keyboardUtils';
import TestContainer from '../../test/TestContainer';
import { assertDocument } from '../utils';
import Dropdown, { DropdownItem, DropdownList, callOrRefocus } from './Dropdown';

describe('Dropdown', () => {
  it('matches snapshot', () => {
    const component = renderer.create(<TestContainer>
      <Dropdown toggle={<button>show more</button>}>
        <DropdownList>
          <DropdownItem onClick={() => null} message='i18n:highlighting:dropdown:delete' />
          <DropdownItem onClick={() => null} href='/wooo' message='i18n:highlighting:dropdown:edit' />
        </DropdownList>
      </Dropdown>
    </TestContainer>);

    const tree = component.toJSON();
    expect(tree).toMatchSnapshot();
  });

  it('matches snapshot for tab hidden (closed)', () => {
    const component = renderer.create(<TestContainer>
      <Dropdown transparentTab={false} toggle={<button>show more</button>}>
        <DropdownList>
          <DropdownItem onClick={() => null} message='i18n:highlighting:dropdown:delete' />
          <DropdownItem onClick={() => null} href='/wooo' message='i18n:highlighting:dropdown:edit' />
        </DropdownList>
      </Dropdown>
    </TestContainer>);

    const tree = component.toJSON();
    expect(tree).toMatchSnapshot();
  });

  it('matches snapshot for tab hidden (open)', () => {
    const component = renderer.create(<TestContainer>
      <Dropdown transparentTab={false} toggle={<button>show more</button>}>
        <DropdownList>
          <DropdownItem onClick={() => null} message='i18n:highlighting:dropdown:delete' />
          <DropdownItem onClick={() => null} href='/wooo' message='i18n:highlighting:dropdown:edit' />
        </DropdownList>
      </Dropdown>
    </TestContainer>);

    renderer.act(() => {
      component.root.findByType('button').props.onClick();
    });

    const tree = component.toJSON();
    expect(tree).toMatchSnapshot();
  });

  it('tab hidden closes on focus lost', () => {
    const useFocusLost = jest.spyOn(useFocusWithin, 'useFocusLost');

    const component = renderer.create(<TestContainer>
      <Dropdown transparentTab={false} toggle={<button>show more</button>}>
        <DropdownList>
          <DropdownItem onClick={() => null} message='i18n:highlighting:dropdown:delete' />
          <DropdownItem onClick={() => null} href='/wooo' message='i18n:highlighting:dropdown:edit' />
        </DropdownList>
      </Dropdown>
    </TestContainer>);

    renderer.act(() => {
      component.root.findByType('button').props.onClick();
    });

    expect(() => component.root.findByType(DropdownList)).not.toThrow();

    renderer.act(() => {
      useFocusLost.mock.calls[0][2]();
    });

    expect(() => component.root.findByType(DropdownList)).toThrow();
  });

  describe('Tab from the ends of the list', () => {
    const tabFrom = (trapFocus: boolean | undefined, itemIndex: number, shiftKey: boolean) => {
      const doc = assertDocument();
      const root = doc.createElement('div');
      doc.body.appendChild(root);
      act(() => {
        ReactDOM.render(<TestContainer>
          <Dropdown transparentTab={false} toggle={<button>show more</button>}>
            <DropdownList trapFocus={trapFocus}>
              <DropdownItem onClick={() => null} message='i18n:highlighting:dropdown:edit' />
              <DropdownItem onClick={() => null} message='i18n:highlighting:dropdown:delete' />
            </DropdownList>
          </Dropdown>
        </TestContainer>, root);
      });
      act(() => { (root.querySelector('.dropdown-toggle') as HTMLElement).click(); });

      const item = root.querySelectorAll('menu button')[itemIndex] as HTMLElement;
      const event = new (doc.defaultView as any).KeyboardEvent('keydown', {key: 'Tab', shiftKey, bubbles: true, cancelable: true});
      item.focus();
      act(() => { item.dispatchEvent(event); });
      const result = {prevented: event.defaultPrevented, active: doc.activeElement};

      ReactDOM.unmountComponentAtNode(root);
      root.remove();
      return result;
    };

    it('wraps Shift+Tab from the first item and Tab from the last by default', () => {
      expect(tabFrom(undefined, 0, true).prevented).toBe(true);
      expect(tabFrom(undefined, 1, false).prevented).toBe(true);
    });

    it('leaves Tab and Shift+Tab to the browser when trapFocus is false', () => {
      expect(tabFrom(false, 0, true).prevented).toBe(false);
      expect(tabFrom(false, 1, false).prevented).toBe(false);
    });
  });

  it('callOrRefocus refocuses when container.match(:hover)', () => {
    const cb = jest.fn();
    const matches = jest.fn().mockReturnValue(true);
    const focus = jest.fn();

    // @ts-expect-error not HTMLElements
    callOrRefocus(cb, {matches}, {focus});
    expect(cb).not.toHaveBeenCalled();
    expect(focus).toHaveBeenCalled();
  });

  it('tab hidden closes on Esc', () => {
    const useOnEscSpy = jest.spyOn(keyboardUtils, 'useOnEsc');

    const component = renderer.create(<TestContainer>
      <Dropdown transparentTab={false} toggle={<button>show more</button>}>
        <DropdownList>
          <DropdownItem onClick={() => null} message='i18n:highlighting:dropdown:delete' />
          <DropdownItem onClick={() => null} href='/wooo' message='i18n:highlighting:dropdown:edit' />
        </DropdownList>
      </Dropdown>
    </TestContainer>);

    renderer.act(() => {
      component.root.findByType('button').props.onClick();
    });

    expect(() => component.root.findByType(DropdownList)).not.toThrow();

    renderer.act(() => {
      useOnEscSpy.mock.calls[0][1]();
    });

    expect(() => component.root.findByType(DropdownList)).toThrow();

    useOnEscSpy.mockClear();
  });

  it('tab hidden focus after Esc', () => {
    const useOnEscSpy = jest.spyOn(keyboardUtils, 'useOnEsc');

    const focus = jest.fn();
    const focus2 = jest.fn();
    const addEventListener = jest.fn();
    const removeEventListener = jest.fn();
    const createNodeMock = () => ({focus, addEventListener, removeEventListener});

    const component = renderer.create(<TestContainer>
      <Dropdown transparentTab={false} toggle={<button>show more</button>}>
        <DropdownList>
          <DropdownItem onClick={() => null} message='i18n:highlighting:dropdown:delete' />
          <DropdownItem onClick={() => null} href='/wooo' message='i18n:highlighting:dropdown:edit' />
        </DropdownList>
      </Dropdown>
    </TestContainer>, {createNodeMock});

    renderer.act(() => {
      component.root.findByType('button').props.onClick();
    });

    expect(() => component.root.findByType(DropdownList)).not.toThrow();

    renderer.act(() => {
      const buttons = component.root.findAllByType('button');

      buttons[1].props.onMouseEnter({target: {focus: focus2}});
    });

    renderer.act(() => {
      useOnEscSpy.mock.calls[0][1]();
    });

    expect(() => component.root.findByType(DropdownList)).toThrow();
    expect(focus).toHaveBeenCalled();
    expect(focus2).toHaveBeenCalled();

    useOnEscSpy.mockClear();
  });

  it(`items have onClick function even if it wasn't passed as prop`, () => {
    const mockEv = { preventDefault: jest.fn() };

    const component = renderer.create(<TestContainer>
      <Dropdown toggle={<button>show more</button>}>
        <DropdownList>
          <DropdownItem message='i18n:highlighting:dropdown:delete' />
          <DropdownItem onClick={() => null} message='i18n:highlighting:dropdown:delete' />
        </DropdownList>
      </Dropdown>
    </TestContainer>);

    renderer.act(() => {
      const items = component.root.findAll((i) => i.props.onClick && i.type === 'button');

      items.forEach((i) => i.props.onClick(mockEv));
      expect(items.length).toBe(2);
    });

    expect(mockEv.preventDefault).toHaveBeenCalledTimes(2);
  });

  it('TabTransparentDropdown handles focus in', () => {
    const component = renderer.create(<TestContainer>
      <Dropdown toggle={<button>show more</button>}>
        <DropdownList>
          <DropdownItem onClick={() => null} message='i18n:highlighting:dropdown:delete' />
        </DropdownList>
      </Dropdown>
    </TestContainer>);

    // Find the dropdown focus wrapper div
    const focusWrapper = component.root.findAll(
      (el) => el.props.className && el.props.className.includes('dropdown-focus-wrapper')
    )[0];

    // Initially, focus-within should not be present
    expect(focusWrapper.props.className).not.toContain('focus-within');

    // Simulate focus in
    renderer.act(() => {
      focusWrapper.props.onFocus();
    });

    // After focus in, focus-within should be present
    const updatedFocusWrapper = component.root.findAll(
      (el) => el.props.className && el.props.className.includes('dropdown-focus-wrapper')
    )[0];
    expect(updatedFocusWrapper.props.className).toContain('focus-within');
  });

  it('TabTransparentDropdown handles focus out when focus moves outside', () => {
    const component = renderer.create(<TestContainer>
      <Dropdown toggle={<button>show more</button>}>
        <DropdownList>
          <DropdownItem onClick={() => null} message='i18n:highlighting:dropdown:delete' />
        </DropdownList>
      </Dropdown>
    </TestContainer>);

    // Find the dropdown focus wrapper div
    const focusWrapper = component.root.findAll(
      (el) => el.props.className && el.props.className.includes('dropdown-focus-wrapper')
    )[0];

    // Simulate focus in first
    renderer.act(() => {
      focusWrapper.props.onFocus();
    });

    // Verify focus-within is present
    let updatedFocusWrapper = component.root.findAll(
      (el) => el.props.className && el.props.className.includes('dropdown-focus-wrapper')
    )[0];
    expect(updatedFocusWrapper.props.className).toContain('focus-within');

    // Simulate focus out to an element outside the dropdown (relatedTarget is outside)
    renderer.act(() => {
      const outsideElement = document?.createElement('div');
      focusWrapper.props.onBlur({
        currentTarget: {
          contains: jest.fn().mockReturnValue(false),
        },
        relatedTarget: outsideElement,
      });
    });

    // After focus out, focus-within should be removed
    updatedFocusWrapper = component.root.findAll(
      (el) => el.props.className && el.props.className.includes('dropdown-focus-wrapper')
    )[0];
    expect(updatedFocusWrapper.props.className).not.toContain('focus-within');
  });

  it('TabTransparentDropdown handles focus out when relatedTarget is null', () => {
    const component = renderer.create(<TestContainer>
      <Dropdown toggle={<button>show more</button>}>
        <DropdownList>
          <DropdownItem onClick={() => null} message='i18n:highlighting:dropdown:delete' />
        </DropdownList>
      </Dropdown>
    </TestContainer>);

    // Find the dropdown focus wrapper div
    const focusWrapper = component.root.findAll(
      (el) => el.props.className && el.props.className.includes('dropdown-focus-wrapper')
    )[0];

    // Simulate focus in first
    renderer.act(() => {
      focusWrapper.props.onFocus();
    });

    // Verify focus-within is present
    let updatedFocusWrapper = component.root.findAll(
      (el) => el.props.className && el.props.className.includes('dropdown-focus-wrapper')
    )[0];
    expect(updatedFocusWrapper.props.className).toContain('focus-within');

    // Simulate focus out with null relatedTarget (focus moved to browser UI or another app)
    renderer.act(() => {
      focusWrapper.props.onBlur({
        currentTarget: {
          contains: jest.fn(),
        },
        relatedTarget: null,
      });
    });

    // After focus out with null relatedTarget, focus-within should be removed
    updatedFocusWrapper = component.root.findAll(
      (el) => el.props.className && el.props.className.includes('dropdown-focus-wrapper')
    )[0];
    expect(updatedFocusWrapper.props.className).not.toContain('focus-within');
  });

  it('TabTransparentDropdown maintains focus when moving within the dropdown', () => {
    const component = renderer.create(<TestContainer>
      <Dropdown toggle={<button>show more</button>}>
        <DropdownList>
          <DropdownItem onClick={() => null} message='i18n:highlighting:dropdown:delete' />
        </DropdownList>
      </Dropdown>
    </TestContainer>);

    // Find the dropdown focus wrapper div
    const focusWrapper = component.root.findAll(
      (el) => el.props.className && el.props.className.includes('dropdown-focus-wrapper')
    )[0];

    // Simulate focus in first
    renderer.act(() => {
      focusWrapper.props.onFocus();
    });

    // Verify focus-within is present
    let updatedFocusWrapper = component.root.findAll(
      (el) => el.props.className && el.props.className.includes('dropdown-focus-wrapper')
    )[0];
    expect(updatedFocusWrapper.props.className).toContain('focus-within');

    // Simulate focus moving to another element within the dropdown (relatedTarget is inside)
    renderer.act(() => {
      const insideElement = document?.createElement('div');
      focusWrapper.props.onBlur({
        currentTarget: {
          contains: jest.fn().mockReturnValue(true),
        },
        relatedTarget: insideElement,
      });
    });

    // Focus-within should still be present because focus is still within the dropdown
    updatedFocusWrapper = component.root.findAll(
      (el) => el.props.className && el.props.className.includes('dropdown-focus-wrapper')
    )[0];
    expect(updatedFocusWrapper.props.className).toContain('focus-within');
  });

  it('TabHiddenDropDown filters out non-native props from being passed to DOM', () => {
    const onToggle = jest.fn();
    const component = renderer.create(<TestContainer>
      <Dropdown
        transparentTab={false}
        toggle={<button>show more</button>}
        onToggle={onToggle}
        data-testid="my-dropdown"
        aria-label="My Dropdown"
      >
        <DropdownList>
          <DropdownItem onClick={() => null} message='i18n:highlighting:dropdown:delete' />
        </DropdownList>
      </Dropdown>
    </TestContainer>);

    // Find the root div element
    const rootDiv = component.root.findAll(
      (el) => el.type === 'div' && el.props['data-testid'] === 'my-dropdown'
    )[0];

    // Verify that safe HTML attributes are passed through
    expect(rootDiv.props['data-testid']).toBe('my-dropdown');
    expect(rootDiv.props['aria-label']).toBe('My Dropdown');

    // Verify that non-native props (onToggle, open, setOpen) are NOT passed to the DOM
    expect(rootDiv.props.onToggle).toBeUndefined();
    expect(rootDiv.props.open).toBeUndefined();
    expect(rootDiv.props.setOpen).toBeUndefined();

    // Verify onToggle is still called when toggle is clicked
    renderer.act(() => {
      component.root.findByType('button').props.onClick();
    });
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('TabTransparentDropdown filters out non-native props from being passed to DOM', () => {
    const onToggle = jest.fn();
    const component = renderer.create(<TestContainer>
      <Dropdown
        toggle={<button>show more</button>}
        onToggle={onToggle}
        data-testid="my-dropdown"
        aria-label="My Dropdown"
      >
        <DropdownList>
          <DropdownItem onClick={() => null} message='i18n:highlighting:dropdown:delete' />
        </DropdownList>
      </Dropdown>
    </TestContainer>);

    // Find the root div element
    const rootDiv = component.root.findAll(
      (el) => el.type === 'div' && el.props['data-testid'] === 'my-dropdown'
    )[0];

    // Verify that safe HTML attributes are passed through
    expect(rootDiv.props['data-testid']).toBe('my-dropdown');
    expect(rootDiv.props['aria-label']).toBe('My Dropdown');

    // Verify that non-native props (onToggle) are NOT passed to the DOM
    expect(rootDiv.props.onToggle).toBeUndefined();
  });
});

describe('DropdownItem', () => {
  it('puts the aria label on the button and the link, not the list item', () => {
    const component = renderer.create(<TestContainer>
      <DropdownItem message='i18n:highlighting:dropdown:edit' ariaMessage='i18n:highlighting:dropdown:edit-highlight:aria-label' />
      <DropdownItem message='i18n:highlighting:dropdown:edit' href='/x' ariaMessage='i18n:highlighting:dropdown:edit-highlight:aria-label' />
    </TestContainer>);

    expect(component.root.findByType('button').props['aria-label']).toBe('Edit highlighted text');
    expect(component.root.findByType('a').props['aria-label']).toBe('Edit highlighted text');
    component.root.findAllByType('li').forEach((li) => expect(li.props['aria-label']).toBeUndefined());
  });
});
