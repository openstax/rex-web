import React from 'react';
import renderer from 'react-test-renderer';
import { renderToDom, dispatchKeyDownEvent } from '../../../../test/reactutils';
import TestContainer from '../../../../test/TestContainer';
import { highlightStyles } from '../../constants';
import ColorPicker from './ColorPicker';
import { HTMLElement, HTMLFieldSetElement, HTMLInputElement, HTMLButtonElement } from '@openstax/types/lib.dom';
import { assertDocument } from '../../../utils';

describe('ColorPicker', () => {
  it('matches snapshot no selection', () => {
    const component = renderer.create(<TestContainer>
      <ColorPicker onChange={jest.fn()} onRemove={jest.fn()} />
    </TestContainer>);
    const tree = component.toJSON();
    expect(tree).toMatchSnapshot();
  });

  it('checks selection', () => {
    const component = renderer.create(<TestContainer>
      <ColorPicker color={highlightStyles[0].label} onChange={jest.fn()} onRemove={jest.fn()} />
    </TestContainer>);

    const [first, ...rest] = component.root.findAllByType('input');
    expect(first.props.checked).toEqual(true);
    rest.forEach((input) => expect(input.props.checked).toEqual(false));
  });

  it('checks selection (multiple)', () => {
    const component = renderer.create(<TestContainer>
      <ColorPicker multiple selected={[highlightStyles[0].label]} onChange={jest.fn()} />
    </TestContainer>);

    const [first, ...rest] = component.root.findAllByType('input');
    expect(first.props.checked).toEqual(true);
    rest.forEach((input) => expect(input.props.checked).toEqual(false));
  });

  it('calls update when changing selection', () => {
    const onChange = jest.fn();
    const onRemove = jest.fn();

    const component = renderer.create(<TestContainer>
      <ColorPicker color={highlightStyles[0].label} onChange={onChange} onRemove={onRemove} />
    </TestContainer>);

    const [, second] = component.root.findAllByType('input');

    second.props.onClick();

    expect(onRemove).not.toHaveBeenCalled();
    expect(onChange).toHaveBeenCalledWith(highlightStyles[1].label);
  });

  it('calls update when changing selection (multiple)', () => {
    const onChange = jest.fn();

    const component = renderer.create(<TestContainer>
      <ColorPicker multiple selected={[highlightStyles[0].label]} onChange={onChange} />
    </TestContainer>);

    const [, second] = component.root.findAllByType('input');

    second.props.onClick();

    expect(onChange).toHaveBeenCalledWith([highlightStyles[0].label, highlightStyles[1].label]);
  });

  it('calls remove when changing selection', () => {
    const onChange = jest.fn();
    const onRemove = jest.fn();

    const component = renderer.create(<TestContainer>
      <ColorPicker color={highlightStyles[0].label} onChange={onChange} onRemove={onRemove} />
    </TestContainer>);

    const [first] = component.root.findAllByType('input');

    first.props.onClick();

    expect(onRemove).toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('labels the group with its translated name', () => {
    const {root} = renderToDom(<TestContainer>
      <ColorPicker onChange={jest.fn()} />
    </TestContainer>);

    expect(root.querySelector('fieldset legend')?.textContent).toEqual('Highlight color');
  });

  it('marks the small variant, whose label is hidden by CSS', () => {
    const {root} = renderToDom(<TestContainer>
      <ColorPicker size='small' onChange={jest.fn()} />
    </TestContainer>);

    expect(root.querySelector('.color-picker-wrapper')?.getAttribute('data-size')).toEqual('small');
  });

  it('calls remove when trashcan is clicked', () => {
    const onChange = jest.fn();
    const onRemove = jest.fn();

    const {root} = renderToDom(<TestContainer>
      <ColorPicker color={highlightStyles[0].label} onChange={onChange} onRemove={onRemove} />
    </TestContainer>);

    const button = root.querySelector('button') as HTMLButtonElement;

    // This should trigger the button, but does not in testing
    dispatchKeyDownEvent({
      element: button as HTMLElement,
      key: 'Enter',
    });

    button.click();
    expect(onRemove).toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('operates as a radiogroup', () => {
    const onChange = jest.fn();
    const onRemove = jest.fn();
    const {root} = renderToDom(
      <TestContainer>
        <ColorPicker color={highlightStyles[0].label} onChange={onChange} onRemove={onRemove} />
      </TestContainer>
    );
    const rg = root.querySelector('fieldset') as HTMLFieldSetElement;

    expect(rg).toBeTruthy();
    rg?.focus();

    const inputs = Array.from(rg.querySelectorAll('input'));
    const checkedIdx = () => {
      const i2 = assertDocument().activeElement as HTMLInputElement;
      return inputs.indexOf(i2);
    };

    expect(checkedIdx()).toBe(0);
    dispatchKeyDownEvent({
      element: rg as HTMLElement,
      key: 'End',
    });
    expect(checkedIdx()).toBe(4);
    dispatchKeyDownEvent({
      element: rg as HTMLElement,
      key: 'ArrowLeft',
    });
    expect(checkedIdx()).toBe(3);
    dispatchKeyDownEvent({
      element: rg as HTMLElement,
      key: 'ArrowRight',
    });
    expect(checkedIdx()).toBe(4);
    dispatchKeyDownEvent({
      element: rg as HTMLElement,
      key: 'Home',
    });
    expect(checkedIdx()).toBe(0);

    dispatchKeyDownEvent({
      element: rg as HTMLElement,
      key: ' ',
    });
    expect(checkedIdx()).toBe(0);

    // Ignores other keys
    dispatchKeyDownEvent({
      element: rg as HTMLElement,
      key: 'ArrowDown',
    });
    expect(checkedIdx()).toBe(0);

  });

  it('focuses on the selected color', () => {
    const onChange = jest.fn();
    const onRemove = jest.fn();
    const {root} = renderToDom(
      <TestContainer>
        <ColorPicker color={highlightStyles[0].label} onChange={onChange} onRemove={onRemove} />
      </TestContainer>
    );
    const rg = root.querySelector('fieldset') as HTMLFieldSetElement;

    expect(rg).toBeTruthy();
    rg?.focus();
  });

  it('sends focus from outside to the selected color, but not from a color in the group', () => {
    const {root} = renderToDom(
      <TestContainer>
        <ColorPicker color={highlightStyles[0].label} onChange={jest.fn()} onRemove={jest.fn()} />
      </TestContainer>
    );
    const rg = root.querySelector('fieldset') as HTMLFieldSetElement;
    const radio = root.querySelector(`input[name="${highlightStyles[0].label}"]`) as HTMLInputElement;

    rg.focus();
    expect(document?.activeElement).toBe(radio);

    rg.focus();
    radio.focus();
    rg.focus();
    expect(document?.activeElement).toBe(rg);
  });

  describe('when the group itself has focus', () => {
    const renderOnGroup = (color?: typeof highlightStyles[number]['label']) => {
      const onChange = jest.fn();
      const onRemove = jest.fn();
      const {root} = renderToDom(
        <TestContainer>
          <ColorPicker color={color} onChange={onChange} onRemove={onRemove} />
        </TestContainer>
      );
      const rg = root.querySelector('fieldset') as HTMLFieldSetElement;
      const inputs = Array.from(rg.querySelectorAll('input'));

      // Focus arriving from a color in the group stays on the group.
      inputs[0].focus();
      rg.focus();

      return { rg, inputs, onChange, onRemove };
    };

    it.each([' ', 'Enter'])('moves focus to the selected color on %p without removing it', (key) => {
      const { rg, inputs, onChange, onRemove } = renderOnGroup(highlightStyles[2].label);
      expect(assertDocument().activeElement).toBe(rg);

      dispatchKeyDownEvent({ element: rg as HTMLElement, key });

      expect(assertDocument().activeElement).toBe(inputs[2]);
      expect(onRemove).not.toHaveBeenCalled();
      expect(onChange).not.toHaveBeenCalled();
    });

    it('moves focus to the first color on Space when no color is selected', () => {
      const { rg, inputs, onChange } = renderOnGroup();

      dispatchKeyDownEvent({ element: rg as HTMLElement, key: ' ' });

      expect(assertDocument().activeElement).toBe(inputs[0]);
      expect(onChange).not.toHaveBeenCalled();
    });

    it('moves the arrow keys from the selected color', () => {
      const { rg, inputs, onChange } = renderOnGroup(highlightStyles[2].label);

      dispatchKeyDownEvent({ element: rg as HTMLElement, key: 'ArrowRight' });

      expect(assertDocument().activeElement).toBe(inputs[3]);
      expect(onChange).toHaveBeenCalledWith(highlightStyles[3].label);
    });
  });

  it('calls remove when changing selection (multiple)', () => {
    const onChange = jest.fn();

    const component = renderer.create(<TestContainer>
      <ColorPicker multiple selected={[highlightStyles[0].label]} onChange={onChange} />
    </TestContainer>);

    const [first] = component.root.findAllByType('input');

    first.props.onClick();

    expect(onChange).toHaveBeenCalledWith([]);
  });

  it('do not call remove if it was not passed', () => {
    const onChange = jest.fn();

    const component = renderer.create(<TestContainer>
      <ColorPicker color={highlightStyles[0].label} onChange={onChange} />
    </TestContainer>);

    const [first] = component.root.findAllByType('input');

    first.props.onClick();

    expect(onChange).not.toHaveBeenCalled();
  });
});
