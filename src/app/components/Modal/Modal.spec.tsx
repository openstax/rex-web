import React from 'react';
import ReactDOM from 'react-dom';
import renderer from 'react-test-renderer';
import Modal from '.';
import TestContainer from '../../../test/TestContainer';
import { assertDocument } from '../../utils';

describe('Modal', () => {
  it('matches snapshot', () => {
    const component = renderer.create(<TestContainer>
      <Modal
        onModalClose={() => null}
        heading='i18n:discard:heading'
      />
    </TestContainer>);

    const tree = component.toJSON();
    expect(tree).toMatchSnapshot();
  });

  it('matches snapshot with children', () => {
    const component = renderer.create(<TestContainer>
      <Modal
        onModalClose={() => null}
        heading='i18n:discard:heading'
      >
        <div>child 1</div>
        <div>child 2</div>
      </Modal>
    </TestContainer>);

    const tree = component.toJSON();
    expect(tree).toMatchSnapshot();
  });

  describe('with a headingId', () => {
    const renderModal = (headingId?: string) => {
      const container = assertDocument().createElement('div');
      ReactDOM.render(<TestContainer>
        <Modal onModalClose={() => null} heading='i18n:discard:heading' headingId={headingId} />
      </TestContainer>, container);
      return container;
    };

    it('is a modal dialog named by its heading', () => {
      const container = renderModal('modal-heading');
      const dialog = container.querySelector('[role="dialog"]')!;

      expect(dialog.getAttribute('aria-modal')).toBe('true');
      expect(dialog.getAttribute('aria-labelledby')).toBe('modal-heading');
      expect(container.querySelector('h1')!.id).toBe('modal-heading');
    });

    it('has no dialog role without one', () => {
      const container = renderModal();

      expect(container.querySelector('[role="dialog"]')).toBeNull();
      expect(container.querySelector('[aria-modal]')).toBeNull();
    });
  });
});
