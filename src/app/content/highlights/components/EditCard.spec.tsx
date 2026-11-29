import { Highlight } from '@openstax/highlighter';
import { HighlightUpdateColorEnum } from '@openstax/highlighter/dist/api';
import React, { ReactElement } from 'react';
import renderer from 'react-test-renderer';
import ReactTestUtils from 'react-dom/test-utils';
import createTestServices from '../../../../test/createTestServices';
import createTestStore from '../../../../test/createTestStore';
import createMockHighlight from '../../../../test/mocks/highlight';
import { testAccountsUser } from '../../../../test/mocks/userLoader';
import { makeFindByTestId } from '../../../../test/reactutils';
import TestContainer from '../../../../test/TestContainer';
import * as selectAuth from '../../../auth/selectors';
import { formatUser } from '../../../auth/utils';
import { assertDocument, assertNotNull, assertWindow } from '../../../utils';
import { highlightStyles } from '../../constants';
import { updateHighlight } from '../actions';
import ColorPicker from './ColorPicker';
import EditCard, { EditCardProps } from './EditCard';
import Note from './Note';
import * as onClickOutsideModule from './utils/onClickOutside';
import { MAIN_CONTENT_ID } from '../../../context/constants';
import { onEscCallbacks } from '../../../reactUtils';
import { renderToDom } from '../../../../test/reactutils';
import { ConfirmationToastProvider } from '../../components/ConfirmationToast';

jest.mock('./ColorPicker', () => (props: any) => <div mock-color-picker='true' data-props={props} />);
jest.mock('./Note', () => (props: any) => <div mock-note='true' data-props={props} ref={props.textareaRef} />);
jest.mock('./Confirmation', () => (props: any) => <div mock-confirmation='true' data-props={props} />);

describe('EditCard', () => {
  const highlight = createMockHighlight('asdf');
  const highlightData = highlight.serialize().data;
  const store = createTestStore();
  const dispatch = jest.spyOn(store, 'dispatch');
  const services = {
    ...createTestServices(),
    dispatch: store.dispatch,
    getState: store.getState,
  };
  let editCardProps: EditCardProps;

  // Test Helper Functions
  const setupAuthenticatedUser = () => {
    const mockSpyUser = jest.spyOn(selectAuth, 'user')
      .mockReturnValue(formatUser(testAccountsUser));
    return () => mockSpyUser.mockClear();
  };

  const renderEditCard = (
    props: EditCardProps
  ) => {
    return renderer.create(
      <TestContainer services={services} store={store}>
        <ConfirmationToastProvider>
          <EditCard {...props} />
        </ConfirmationToastProvider>
      </TestContainer>
    );
  };

  const renderAuthenticatedEditCard = (props: object) => {
    // Provide sensible defaults for all required EditCardProps
    const defaultProps: Omit<EditCardProps, 'highlight'> = {
      view: 'editor',
      isActive: false,
      hasUnsavedHighlight: false,
      locationFilterId: 'test-location',
      pageId: 'test-page',
      onCreate: jest.fn(),
      onBlur: jest.fn(),
      setAnnotationChangesPending: jest.fn(),
      onRemove: jest.fn(),
      onCancel: jest.fn(),
      onHeightChange: jest.fn(),
      className: '',
      shouldFocusCard: false,
    };
    const cleanup = setupAuthenticatedUser();
    const component = renderEditCard({ ...defaultProps, ...props } as EditCardProps);
    return { component, cleanup };
  };

  beforeEach(() => {
    jest.resetAllMocks();
    highlight.elements = [assertDocument().createElement('span')];
    editCardProps = {
      view: 'editor',
      isActive: true,
      highlight: highlight as unknown as Highlight,
      onBlur: jest.fn(),
      onCancel: jest.fn(),
      onCreate: jest.fn(),
      onRemove: jest.fn(),
      setAnnotationChangesPending: jest.fn(),
      hasUnsavedHighlight: false,
      locationFilterId: 'lfi',
      pageId: 'pid',
      onHeightChange: jest.fn(),
      className: '',
      shouldFocusCard: false
    };
  });

  describe('Snapshots and Rendering', () => {
    it('matches snapshot when focused', () => {
      const data = {
        ...highlight,
        color: highlightStyles[0].label,
        scopeId: 'test-scope',
      } as any;
      const component = renderer.create(
        <TestContainer services={services} store={store}>
          <EditCard {...editCardProps} view='login' data={data} isActive={true} shouldFocusCard={true} />
        </TestContainer>
      );

      const tree = component.toJSON();
      expect(tree).toMatchSnapshot();
    });

    it('matches snapshot with data for authenticated user', () => {
      const { component, cleanup } = renderAuthenticatedEditCard({
        ...editCardProps,
        isActive: true,
        shouldFocusCard: true,
      });

      const tree = component.toJSON();
      expect(tree).toMatchSnapshot();
      cleanup();
    });

    it('matches snapshot when editing', () => {
      highlight.getStyle.mockReturnValue('red');
      const { component, cleanup } = renderAuthenticatedEditCard({
        ...editCardProps,
        data: highlightData,
        isActive: true,
        shouldFocusCard: true,
      });

      const note = component.root.findByType(Note);
      renderer.act(() => {
        note.props.onChange('asdf');
      });

      const tree = component.toJSON();
      expect(tree).toMatchSnapshot();

      cleanup();
    });

    it('shows create highlight message for new highlight', () => {
      const newHighlight = { ...highlight, elements: [] };
      const { component, cleanup } = renderAuthenticatedEditCard({
        ...editCardProps,
        highlight: newHighlight,
        data: highlightData,
        view: 'createPrompt',
        isActive: true,
        shouldFocusCard: false,
      });

      const button = component.root.findByType('button');
      expect(button.props.children.props.id).toBe('i18n:highlighting:create-instructions');
      cleanup();
    });

    it('matches snapshot without data', () => {
      const component = renderer.create(
        <TestContainer services={services} store={store}>
          <EditCard {...editCardProps} view='login' isActive={true} />
        </TestContainer>
      );

      const tree = component.toJSON();
      expect(tree).toMatchSnapshot();
    });
  });

  describe('ColorPicker onRemove Handling', () => {
    it('chains ColorPicker onRemove for highlight without note', () => {
      const data = {
        ...highlightData,
        annotation: '',
        color: 'red',
      };
      const { component, cleanup } = renderAuthenticatedEditCard({
        ...editCardProps,
        isActive: true,
        data,
        shouldFocusCard: true,
      });

      const picker = component.root.findByType(ColorPicker);

      renderer.act(() => {
        picker.props.onRemove();
      });

      expect(editCardProps.onRemove).toHaveBeenCalled();
      cleanup();
    });

    it('doesn\'t chain ColorPicker onRemove if there is a note', () => {
      const data = {
        ...highlightData,
        annotation: 'asdf',
      };
      const { component, cleanup } = renderAuthenticatedEditCard({
        ...editCardProps,
        data,
        isActive: true,
      });

      const picker = component.root.findByType(ColorPicker);

      expect(picker.props.onRemove).toBeNull();
      cleanup();
    });

    it('doesn\'t chain ColorPicker onRemove if there is no data', () => {
      const { component, cleanup } = renderAuthenticatedEditCard({
        ...editCardProps,
        isActive: true,
        shouldFocusCard: true,
      });

      const picker = component.root.findByType(ColorPicker);

      expect(picker.props.onRemove).toBeNull();
      cleanup();
    });

    it('doesn\'t chain ColorPicker onRemove if there is a pending note', () => {
      highlight.getStyle.mockReturnValue('red');
      const data = {
        ...highlightData,
        annotation: '',
      };
      const { component, cleanup } = renderAuthenticatedEditCard({
        ...editCardProps,
        data,
        isActive: true,
        shouldFocusCard: true,
      });

      const note = component.root.findByType(Note);
      renderer.act(() => {
        note.props.onChange('asdf');
      });

      const picker = component.root.findByType(ColorPicker);

      expect(picker.props.onRemove).toBeNull();
      cleanup();
    });
  });

  describe('Annotation Editing and Form State', () => {
    it('cancelling resets the form state', () => {
      highlight.getStyle.mockReturnValue('red');
      const data = {
        ...highlightData,
        annotation: 'qwer',
      };
      const { component, cleanup } = renderAuthenticatedEditCard({
        ...editCardProps,
        data,
        isActive: true,
      });
      const findByTestId = makeFindByTestId(component.root);

      const note = component.root.findByType(Note);
      renderer.act(() => {
        note.props.onChange('asdf');
      });

      expect(component.root.findAllByType('button').length).toBe(2);
      expect(note.props.note).toBe('asdf');

      const cancel = findByTestId('cancel');
      renderer.act(() => {
        cancel.props.onClick({ preventDefault: jest.fn() });
      });

      expect(note.props.note).toBe('qwer');
      expect(editCardProps.onBlur).not.toHaveBeenCalled();
      expect(component.root.findAllByType('button').length).toBe(0);
      cleanup();
    });

    it('saving annotation dispatches updateHighlight action', () => {
      const { component, cleanup } = renderAuthenticatedEditCard({
        ...editCardProps,
        data: highlightData,
        locationFilterId: 'locationId',
        pageId: 'pageId',
        isActive: true,
        onCreate: jest.fn(),
        shouldFocusCard: true,
      });
      const findByTestId = makeFindByTestId(component.root);

      const note = component.root.findByType(Note);
      renderer.act(() => {
        note.props.onChange('asdf');
      });

      const saveButton = findByTestId('save');
      renderer.act(() => {
        saveButton.props.onClick({ preventDefault: jest.fn() });
      });

      expect(dispatch).toHaveBeenCalledWith(updateHighlight({
        highlight: { color: highlightData.style as any, annotation: 'asdf' },
        id: highlightData.id,
      }, {
        locationFilterId: 'locationId',
        pageId: 'pageId',
        preUpdateData: {
          highlight: {
            annotation: highlightData.annotation,
            color: highlightData.style as HighlightUpdateColorEnum,
          },
          id: highlightData.id,
        },
      }));
      expect(editCardProps.onBlur).not.toHaveBeenCalled();
      expect(component.root.findAllByType('button').length).toBe(0);
      expect(editCardProps.onCancel).toHaveBeenCalled();
      cleanup();
    });

    it('responds to annotation changes by calling setAnnotationChangesPending', () => {
      highlight.getStyle.mockReturnValue('red');
      const data = {
        ...highlightData,
        annotation: 'qwer',
      };
      const { component, cleanup } = renderAuthenticatedEditCard({
        ...editCardProps,
        data,
        isActive: true,
        hasUnsavedHighlight: false,
      });
      const note = component.root.findByType(Note);

      renderer.act(() => {
        note.props.onChange('');
      });
      expect(editCardProps.setAnnotationChangesPending).toHaveBeenCalledWith(true);
      cleanup();
    });

    it('calls setAnnotationChangesPending(false) when changes are reverted', () => {
      highlight.getStyle.mockReturnValue('red');
      const data = {
        ...highlightData,
        annotation: 'qwer',
      };
      const { component, cleanup } = renderAuthenticatedEditCard({
        ...editCardProps,
        data,
        isActive: true,
        hasUnsavedHighlight: false,
      });
      const note = component.root.findByType(Note);

      renderer.act(() => {
        note.props.onChange('');
      });
      renderer.act(() => {
        note.props.onChange('qwer');
      });
      expect(editCardProps.setAnnotationChangesPending).toHaveBeenNthCalledWith(1, true);
      expect(editCardProps.setAnnotationChangesPending).toHaveBeenLastCalledWith(false);
      cleanup();
    });
  });

  describe('Confirmation Dialog', () => {
    it('shows confirmation when removing note', () => {
      const data = {
        ...highlightData,
        annotation: 'qwer',
      };
      const { component, cleanup } = renderAuthenticatedEditCard({
        ...editCardProps,
        data,
        isActive: true,
      });
      const findByTestId = makeFindByTestId(component.root);

      const note = component.root.findByType(Note);
      renderer.act(() => {
        note.props.onChange('');
      });

      const saveButton = findByTestId('save');
      renderer.act(() => {
        saveButton.props.onClick({ preventDefault: jest.fn() });
      });

      expect(() => findByTestId('confirm-delete')).not.toThrow();
      cleanup();
    });

    it('saves when confirmation is confirmed', () => {
      const data = {
        ...highlightData,
        annotation: 'qwer',
      };
      const { component, cleanup } = renderAuthenticatedEditCard({
        ...editCardProps,
        locationFilterId: 'locationId',
        pageId: 'pageId',
        isActive: true,
        data,
      });
      const findByTestId = makeFindByTestId(component.root);

      const note = component.root.findByType(Note);
      renderer.act(() => {
        note.props.onChange('');
      });

      const saveButton = findByTestId('save');
      renderer.act(() => {
        saveButton.props.onClick({ preventDefault: jest.fn() });
      });

      const confirmation = findByTestId('confirm-delete');
      renderer.act(() => {
        confirmation.props.onConfirm();
      });

      expect(() => findByTestId('confirm-delete')).toThrow();
      expect(dispatch).toHaveBeenCalledWith(updateHighlight({
        highlight: { color: highlightData.style as any, annotation: '' },
        id: highlightData.id,
      }, {
        locationFilterId: 'locationId',
        pageId: 'pageId',
        preUpdateData: {
          highlight: {
            annotation: data.annotation,
            color: data.style as HighlightUpdateColorEnum,
          },
          id: highlightData.id,
        },
      }));
      expect(editCardProps.onBlur).not.toHaveBeenCalled();
      expect(editCardProps.onCancel).toHaveBeenCalled();
      cleanup();
    });

    it('restores previous note when confirmation is cancelled', () => {
      highlight.getStyle.mockReturnValue('red');
      const data = {
        ...highlightData,
        annotation: 'qwer',
      };
      const { component, cleanup } = renderAuthenticatedEditCard({
        ...editCardProps,
        data,
        isActive: true,
      });
      const findByTestId = makeFindByTestId(component.root);

      const note = component.root.findByType(Note);
      renderer.act(() => {
        note.props.onChange('');
      });

      const saveButton = findByTestId('save');
      renderer.act(() => {
        saveButton.props.onClick({ preventDefault: jest.fn() });
      });

      const confirmation = findByTestId('confirm-delete');
      renderer.act(() => {
        confirmation.props.onCancel();
      });

      expect(() => findByTestId('confirm-delete')).toThrow();
      expect(dispatch).not.toHaveBeenCalled();
      expect(note.props.note).toBe('qwer');
      cleanup();
    });
  });

  describe('Color Changes', () => {
    it('handles color change on existing highlight', () => {
      const { component, cleanup } = renderAuthenticatedEditCard({
        ...editCardProps,
        data: highlightData,
        locationFilterId: 'locationId',
        pageId: 'pageId',
        isActive: true,
        shouldFocusCard: true,
      });

      const picker = component.root.findByType(ColorPicker);
      renderer.act(() => {
        picker.props.onChange('blue');
      });

      expect(highlight.setStyle).toHaveBeenCalledWith('blue');
      expect(store.dispatch).toHaveBeenCalledWith(updateHighlight({
        highlight: { annotation: highlightData.annotation, color: 'blue' as any },
        id: highlightData.id,
      }, {
        locationFilterId: 'locationId',
        pageId: 'pageId',
        preUpdateData: {
          highlight: {
            annotation: highlightData.annotation,
            color: highlightData.style as HighlightUpdateColorEnum,
          },
          id: highlightData.id,
        },
      }));
      cleanup();
    });
  });

  describe('Focus Management', () => {
    it('sets default color and creates highlight when focusing note on new highlight', () => {
      const { component, cleanup } = renderAuthenticatedEditCard({
        ...editCardProps,
        shouldFocusCard: true,
      });

      const note = component.root.findByType(Note);
      renderer.act(() => {
        note.props.onFocus();
      });

      expect(highlight.setStyle).toHaveBeenCalledWith(highlightStyles[0].label);
      expect(editCardProps.onCreate).toHaveBeenCalled();
      cleanup();
    });

    it('does not create highlight when focusing note on existing highlight', () => {
      highlight.getStyle.mockReturnValue('red');
      const { component, cleanup } = renderAuthenticatedEditCard({
        ...editCardProps,
        data: highlightData,
        shouldFocusCard: true,
      });

      const note = component.root.findByType(Note);
      renderer.act(() => {
        note.props.onFocus();
      });

      expect(highlight.setStyle).not.toHaveBeenCalled();
      expect(editCardProps.onCreate).not.toHaveBeenCalled();
      cleanup();
    });

    it('focuses textarea when shouldFocusCard is true', () => {
      const editCard = assertDocument().createElement('div');
      const textarea = assertDocument().createElement('textarea');

      const spyTextareaFocus = jest.spyOn(textarea, 'focus');

      const createNodeMock = (element: ReactElement) => {
        if (element.type === 'form') {
          return editCard;
        } else {
          return textarea;
        }
      };

      const cleanup = setupAuthenticatedUser();
      const onHeightChange = jest.fn();

      renderer.create(
        <TestContainer services={services} store={store}>
          <EditCard {...editCardProps} onHeightChange={onHeightChange} shouldFocusCard={true} />
        </TestContainer>,
        { createNodeMock }
      );

      // Wait for hooks
      renderer.act(() => undefined);

      expect(spyTextareaFocus).toHaveBeenCalledTimes(1);
      cleanup();
    });

    it('hideCardEvent leaves edit mode for an annotated highlight, not just focus', () => {
      // Escape in an emptied textarea makes Note announce hideCardEvent. LoginOrEdit renders the
      // form whenever the highlight has a saved annotation, regardless of shouldFocusCard, so
      // moving focus alone left the form open and the next Tab routed straight back into it.
      highlight.getStyle.mockReturnValue('red');
      const data = { ...highlightData, annotation: 'qwer' };

      const { component, cleanup } = renderAuthenticatedEditCard({
        ...editCardProps,
        data,
        isActive: true,
      });

      // Flush mount effects so the hideCardEvent listener is registered.
      renderer.act(() => undefined);

      // Editing starts active for an annotated highlight, so Save/Cancel are rendered.
      expect(component.root.findAllByType('button').length).toBe(2);

      renderer.act(() => {
        assertDocument().dispatchEvent(new CustomEvent('hideCardEvent', { bubbles: true }));
      });

      expect(editCardProps.onCancel).toHaveBeenCalled();
      expect(component.root.findAllByType('button').length).toBe(0);

      // Unmounting detaches the listener, so a later event cannot reach a dead component.
      (editCardProps.onCancel as jest.Mock).mockClear();
      renderer.act(() => component.unmount());
      renderer.act(() => {
        assertDocument().dispatchEvent(new CustomEvent('hideCardEvent', { bubbles: true }));
      });
      expect(editCardProps.onCancel).not.toHaveBeenCalled();

      cleanup();
    });

    it('cancelling resets the form state', () => {
      highlight.getStyle.mockReturnValue('red');
      const data = {
        ...highlightData,
        annotation: 'qwer',
      };
      // Create a ref with a textarea element for testing
      const textareaRef = React.createRef<HTMLTextAreaElement>();
      const textarea = assertDocument().createElement('textarea');
      (textareaRef as any).current = textarea;

      const { component, cleanup } = renderAuthenticatedEditCard({
        ...editCardProps,
        data,
        isActive: true,
      });
      const findByTestId = makeFindByTestId(component.root);

      const note = component.root.findByType(Note);
      // Assign the ref with focus spy
      (note.props.textareaRef as any).current = textarea;
      const spyTextareaFocus = jest.spyOn(textarea, 'focus');
      // The textarea must be in the document for the bubbling hideCardEvent to reach it.
      assertDocument().body.appendChild(textarea);
      const hideCardEvents: string[] = [];
      const hideCardListener = () => hideCardEvents.push('hideCardEvent');
      assertDocument().addEventListener('hideCardEvent', hideCardListener);

      renderer.act(() => {
        note.props.onChange('asdf');
      });

      expect(component.root.findAllByType('button').length).toBe(2);
      expect(note.props.note).toBe('asdf');

      const cancel = findByTestId('cancel');

      renderer.act(() => {
        cancel.props.onClick({ preventDefault: jest.fn() });
      });

      expect(note.props.note).toBe('qwer');
      expect(editCardProps.onBlur).not.toHaveBeenCalled();
      expect(component.root.findAllByType('button').length).toBe(0);
      // Cancelling must not focus the textarea: setEditing(false) unmounts it, so focus would fall
      // to <body> and the Tab router would lose its boundary. It announces the close instead, and
      // CardWrapper returns focus to the highlight.
      expect(spyTextareaFocus).not.toHaveBeenCalled();
      expect(hideCardEvents).toEqual(['hideCardEvent']);

      assertDocument().removeEventListener('hideCardEvent', hideCardListener);
      textarea.remove();
      cleanup();
    });

  });

  describe('Leaving edit mode', () => {
    const annotated = () => {
      highlight.getStyle.mockReturnValue('red');
      const { component, cleanup } = renderAuthenticatedEditCard({
        ...editCardProps,
        data: { ...highlightData, annotation: 'qwer' },
        isActive: true,
      });
      // Flush mount effects so the hideCardEvent listener and the Esc callback are registered.
      renderer.act(() => undefined);
      const note = component.root.findByType(Note);
      renderer.act(() => {
        note.props.onChange('asdf');
      });
      return { component, note, cleanup };
    };

    const triggers: Array<[string, (component: renderer.ReactTestRenderer) => void]> = [
      ['the Cancel button', (component) => renderer.act(() => {
        makeFindByTestId(component.root)('cancel').props.onClick({ preventDefault: jest.fn() });
      })],
      ['Escape', () => renderer.act(() => {
        onEscCallbacks[onEscCallbacks.length - 1]();
      })],
      ['hideCardEvent', () => renderer.act(() => {
        assertDocument().dispatchEvent(new CustomEvent('hideCardEvent', { bubbles: true }));
      })],
    ];

    beforeEach(() => {
      onEscCallbacks.length = 0;
    });

    triggers.forEach(([name, trigger]) => {
      it(`${name} discards the typed note, clears the unsaved flag and closes the form`, () => {
        const { component, note, cleanup } = annotated();
        expect(component.root.findAllByType('button').length).toBe(2);
        expect(note.props.note).toBe('asdf');

        trigger(component);

        expect(note.props.note).toBe('qwer');
        expect(editCardProps.setAnnotationChangesPending).toHaveBeenLastCalledWith(false);
        expect(editCardProps.onCancel).toHaveBeenCalled();
        expect(component.root.findAllByType('button').length).toBe(0);
        expect(editCardProps.onBlur).not.toHaveBeenCalled();
        cleanup();
      });

      it(`${name} announces hideCardEvent exactly once so the card wrapper can return focus`, () => {
        const { component, note, cleanup } = annotated();
        const textarea = assertDocument().createElement('textarea');
        (note.props.textareaRef as any).current = textarea;
        assertDocument().body.appendChild(textarea);
        const announced = jest.fn();
        assertDocument().addEventListener('hideCardEvent', announced);

        trigger(component);

        expect(announced).toHaveBeenCalledTimes(1);

        assertDocument().removeEventListener('hideCardEvent', announced);
        textarea.remove();
        cleanup();
      });
    });

    it('clears the unsaved flag when an earlier hideCardEvent listener removes the editor first', () => {
      // CardWrapper listens first and its update can remove the editor before the editor's own
      // listener has run, so a discarded draft must not stay counted as unsaved.
      let component: renderer.ReactTestRenderer | undefined;
      const removeEditor = () => renderer.act(() => component?.unmount());
      assertDocument().addEventListener('hideCardEvent', removeEditor);

      const rendered = renderAuthenticatedEditCard({
        ...editCardProps,
        data: { ...highlightData, annotation: undefined },
        isActive: true,
        shouldFocusCard: true,
      });
      component = rendered.component;
      renderer.act(() => undefined);
      renderer.act(() => {
        rendered.component.root.findByType(Note).props.onChange('draft');
      });
      expect(editCardProps.setAnnotationChangesPending).toHaveBeenLastCalledWith(true);

      // Not wrapped in act: a native event is not batched, so the first listener's update is applied
      // before the next listener runs. React warns about updates outside act, which is expected here.
      const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
      makeFindByTestId(rendered.component.root)('cancel').props.onClick({ preventDefault: jest.fn() });
      consoleError.mockRestore();

      expect(editCardProps.setAnnotationChangesPending).toHaveBeenLastCalledWith(false);
      assertDocument().removeEventListener('hideCardEvent', removeEditor);
      rendered.cleanup();
    });

    it('cancelling the delete confirmation goes back to editing the note', () => {
      const { component, cleanup } = renderAuthenticatedEditCard({
        ...editCardProps,
        data: { ...highlightData, annotation: 'qwer' },
        isActive: true,
      });
      const findByTestId = makeFindByTestId(component.root);
      renderer.act(() => {
        component.root.findByType(Note).props.onChange('');
      });
      renderer.act(() => {
        findByTestId('save').props.onClick({ preventDefault: jest.fn() });
      });
      expect(component.root.findAllByType('button').length).toBe(0);

      const confirmation = findByTestId('confirm-delete');
      renderer.act(() => {
        confirmation.props.onCancel();
      });

      expect(component.root.findAllByType('button').length).toBe(2);
      cleanup();
    });

    it('pressing Escape in the delete confirmation closes it and goes back to editing', () => {
      const { component, cleanup } = renderAuthenticatedEditCard({
        ...editCardProps,
        data: { ...highlightData, annotation: 'qwer' },
        isActive: true,
      });
      const findByTestId = makeFindByTestId(component.root);
      renderer.act(() => {
        component.root.findByType(Note).props.onChange('');
      });
      renderer.act(() => {
        findByTestId('save').props.onClick({ preventDefault: jest.fn() });
      });
      renderer.act(() => {
        findByTestId('confirm-delete').props.onCancel();
      });

      expect(() => findByTestId('confirm-delete')).toThrow();
      expect(component.root.findByType(Note).props.note).toBe('qwer');
      cleanup();
    });

    it('saving an emptied note on a highlight that has no note saves without asking', () => {
      const { component, cleanup } = renderAuthenticatedEditCard({
        ...editCardProps,
        data: { ...highlightData, annotation: undefined },
        isActive: true,
        shouldFocusCard: true,
      });
      const findByTestId = makeFindByTestId(component.root);
      renderer.act(() => {
        component.root.findByType(Note).props.onChange('');
      });
      renderer.act(() => {
        findByTestId('save').props.onClick({ preventDefault: jest.fn() });
      });

      expect(() => findByTestId('confirm-delete')).toThrow();
      expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({
        payload: expect.objectContaining({ id: highlightData.id }),
      }));
      expect(editCardProps.onCancel).toHaveBeenCalled();
      cleanup();
    });

    it('saving a note puts focus back on the highlight', () => {
      const { component, cleanup } = renderAuthenticatedEditCard({
        ...editCardProps,
        data: highlightData,
        isActive: true,
        shouldFocusCard: true,
      });
      renderer.act(() => {
        component.root.findByType(Note).props.onChange('asdf');
      });
      renderer.act(() => {
        makeFindByTestId(component.root)('save').props.onClick({ preventDefault: jest.fn() });
      });

      expect(highlight.focus).toHaveBeenCalled();
      cleanup();
    });
  });

  describe('Tab trapping', () => {
    const trapMarkers = (component: renderer.ReactTestRenderer) =>
      component.root.findAll((node) => node.props['data-editing'] === 'true');

    it('marks an existing highlight open edit form as trap-controlled', () => {
      const { component, cleanup } = renderAuthenticatedEditCard({
        ...editCardProps,
        shouldFocusCard: true,
      });

      // The data-editing marker tells CardWrapper's Tab-routing to step aside so the trap can
      // cycle the form's controls (color picker, trash, note), instead of routing focus out.
      expect(trapMarkers(component)).toHaveLength(1);
      cleanup();
    });

    it('does not mark a new selection create form', () => {
      const { component, cleanup } = renderAuthenticatedEditCard({
        ...editCardProps,
        highlight: { ...highlight, elements: [] } as unknown as Highlight,
        shouldFocusCard: true,
      });

      expect(trapMarkers(component)).toHaveLength(0);
      cleanup();
    });
  });

  describe('Event Handling', () => {
    it('blurs but keeps the selection when navigating to different elements on new highlight', () => {
      const cleanup = setupAuthenticatedUser();
      const onHeightChange = jest.fn();
      const removeAllRanges = jest.spyOn(assertNotNull(assertDocument().getSelection(), 'no selection'), 'removeAllRanges');

      renderToDom(
        <div id={MAIN_CONTENT_ID} tabIndex={-1}>
          <TestContainer services={services} store={store}>
            <a href='#foo'>text</a>
            <EditCard
              {...{ ...editCardProps, hasUnsavedHighlight: false }}
              onHeightChange={onHeightChange}
              isActive={true}
              shouldFocusCard={true}
            />
          </TestContainer>
        </div>
      );

      document?.getElementById(MAIN_CONTENT_ID)?.focus();
      document?.querySelector('a')?.focus();
      document?.getElementById(MAIN_CONTENT_ID)?.focus();
      expect(editCardProps.onBlur).toHaveBeenCalledTimes(1);
      expect(removeAllRanges).not.toHaveBeenCalled();
      removeAllRanges.mockRestore();
      cleanup();
      jest.resetAllMocks();
    });

    it('doesn\'t blur when there is data (existing highlight)', () => {
      const cleanup = setupAuthenticatedUser();
      const onHeightChange = jest.fn();
      const data = {
        ...highlight,
        color: highlightStyles[0].label,
        scopeId: 'test-scope',
      } as any;

      const component = renderToDom(
        <div id={MAIN_CONTENT_ID} tabIndex={-1}>
          <TestContainer services={services} store={store}>
            <a href='#foo'>text</a>
            <EditCard
              {...{
                ...editCardProps,
                hasUnsavedHighlight: false,
              }}
              view='createPrompt'
              data={data}
              onHeightChange={onHeightChange}
              isActive={true}
            />
          </TestContainer>
        </div>
      );

      document?.getElementById(MAIN_CONTENT_ID)?.focus();
      document?.querySelector('a')?.focus();
      document?.getElementById(MAIN_CONTENT_ID)?.focus();
      expect(editCardProps.onBlur).not.toHaveBeenCalled();
      const button = component.node.querySelector('button') as HTMLButtonElement;
      const preventDefault = jest.fn();
      document!.dispatchEvent = jest.fn();

      // mousedown only preserves the live selection (preventDefault on primary button);
      // it no longer dispatches, so the selection isn't collapsed before activation.
      ReactTestUtils.Simulate.mouseDown(button, { preventDefault, button: 1 });
      expect(preventDefault).not.toHaveBeenCalled();
      ReactTestUtils.Simulate.mouseDown(button, { preventDefault, button: 0 });
      expect(preventDefault).toHaveBeenCalled();
      expect(document!.dispatchEvent).not.toHaveBeenCalled();

      // activation happens on click, which fires for mouse and keyboard (Enter/Space) alike
      ReactTestUtils.Simulate.click(button);
      expect(document!.dispatchEvent).toHaveBeenCalled();

      cleanup();
    });

    it('calls onHeightChange when element mounts', () => {
      const onClickOutside = jest.spyOn(onClickOutsideModule, 'default');
      onClickOutside.mockReturnValue(() => () => null);

      const cleanup = setupAuthenticatedUser();
      const onHeightChange = jest.fn();
      const createNodeMock = () => assertDocument().createElement('div');

      const component = renderer.create(
        <TestContainer services={services} store={store}>
          <EditCard
            {...editCardProps}
            isActive={true}
            onHeightChange={onHeightChange}
            shouldFocusCard={true}
          />
        </TestContainer>,
        { createNodeMock }
      );

      expect(onHeightChange).not.toHaveBeenCalled();

      // Wait for mount
      renderer.act(() => undefined);

      expect(() => component.root.findByProps({
        'data-analytics-region': 'edit-note',
      })).not.toThrow();
      expect(onHeightChange).toHaveBeenCalled();
      cleanup();
    });
  });

  describe('Analytics', () => {
    it('tracks showCreate event for authenticated user on active card', () => {
      const onClickOutside = jest.spyOn(onClickOutsideModule, 'default');
      onClickOutside.mockReturnValue(() => () => null);

      const cleanup = setupAuthenticatedUser();

      const spyAnalytics = jest.spyOn(services.analytics.showCreate, 'track');

      const component = renderer.create(
        <TestContainer services={services} store={store}>
          <EditCard
            {...editCardProps}
            isActive={true}
            data={undefined}
            shouldFocusCard={true}
          />
        </TestContainer>
      );

      expect(spyAnalytics).not.toHaveBeenCalled();

      // Wait for React.useEffect
      renderer.act(() => undefined);

      expect(() => component.root.findByProps({
        'data-analytics-region': 'highlighting-login',
      })).toThrow();
      expect(spyAnalytics).toHaveBeenCalled();
      cleanup();
    });

    it('hides the login box but keeps the selection when login is cancelled', () => {
      const component = renderEditCard({
        ...editCardProps,
        view: 'login',
        isActive: true,
        shouldFocusCard: true,
      } as EditCardProps);

      // The shared test setup replaces window.getSelection, so make it return the same selection as
      // document.getSelection; otherwise clearing it through either one would go unnoticed.
      const selection = assertNotNull(assertDocument().getSelection(), 'no selection');
      const getSelectionSpy = jest.spyOn(assertWindow(), 'getSelection').mockReturnValue(selection);
      const removeAllRanges = jest.spyOn(selection, 'removeAllRanges');

      const confirmation = component.root.findByProps({ 'mock-confirmation': 'true' });
      renderer.act(() => {
        confirmation.props['data-props'].onCancel();
      });

      expect(editCardProps.onBlur).toHaveBeenCalled();
      expect(removeAllRanges).not.toHaveBeenCalled();
      removeAllRanges.mockRestore();
      getSelectionSpy.mockRestore();
    });
  });
});
