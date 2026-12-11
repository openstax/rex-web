import React from 'react';
import ReactTestUtils from 'react-dom/test-utils';
import renderer, { act } from 'react-test-renderer';
import createTestStore from '../../../../test/createTestStore';
import { book, shortPage } from '../../../../test/mocks/archiveLoader';
import { renderToDom } from '../../../../test/reactutils';
import TestContainer from '../../../../test/TestContainer';
import { Store } from '../../../types';
import { assertDefined, assertNotNull, assertWindow } from '../../../utils';
import { receiveBook, receivePage } from '../../actions';
import { content } from '../../routes';
import LoaderWrapper from '../../styles/LoaderWrapper';
import { LinkedArchiveTreeSection } from '../../types';
import { findArchiveTreeNodeById, splitTitleParts } from '../../utils/archiveTreeUtils';
import {
  receivePracticeLaunch,
  receivePracticeLaunchError,
  receivePracticeQuestionsSummary,
  setSelectedSection,
} from '../actions';
import EmptyScreen, { EmptyScreenStatus } from './EmptyScreen';
import Filters from './Filters';
import ShowPracticeQuestions, { SectionTitle } from './ShowPracticeQuestions';

jest.mock('./EmptyScreen', () => ({
  __esModule: true,
  default: (props: any) => <div data-mock-empty-section {...props} />,
  EmptyScreenStatus: () => <div data-mock-empty-screen-status />,
}));

describe('ShowPracticeQuestions', () => {
  let store: Store;
  let render: () => JSX.Element;
  let onUnhandledEscape: jest.Mock;
  let sectionWithAssessment: LinkedArchiveTreeSection;
  let sectionWithoutAssessment: LinkedArchiveTreeSection;
  let lastSectionWithAssessment: LinkedArchiveTreeSection;

  beforeEach(() => {
    store = createTestStore();
    onUnhandledEscape = jest.fn();
    render = () => <TestContainer store={store}>
      <ShowPracticeQuestions onUnhandledEscape={onUnhandledEscape} />
    </TestContainer>;
    sectionWithAssessment = assertDefined(
      findArchiveTreeNodeById(book.tree, 'testbook1-testpage2-uuid'),
      'mock file has been changed'
    ) as LinkedArchiveTreeSection;
    sectionWithoutAssessment = assertDefined(
      findArchiveTreeNodeById(book.tree, 'testbook1-testpage11-uuid'),
      'mock file has been changed'
    ) as LinkedArchiveTreeSection;
    lastSectionWithAssessment = assertDefined(
      findArchiveTreeNodeById(book.tree, 'testbook1-testpage3-uuid'),
      'mock file has been changed'
    ) as LinkedArchiveTreeSection;
    jest.spyOn(content, 'getUrl')
      .mockReturnValue('mockedUrl');

    store.dispatch(receiveBook(book));
    store.dispatch(receivePage({...shortPage, references: []}));
    store.dispatch(receivePracticeQuestionsSummary({
      assessmentIds: {
        [sectionWithAssessment.id]: 'assessment-1',
        [lastSectionWithAssessment.id]: 'assessment-2',
      },
      bookId: book.id,
    }));
  });

  it('renders a loader until the page loads', () => {
    store = createTestStore();
    store.dispatch(receiveBook(book));
    store.dispatch(receivePracticeQuestionsSummary({
      assessmentIds: { [sectionWithAssessment.id]: 'assessment-1' },
      bookId: book.id,
    }));

    const component = renderer.create(render());

    expect(() => component.root.findByType(LoaderWrapper)).not.toThrow();
    expect(() => component.root.findByType(EmptyScreenStatus)).toThrow();

    act(() => {
      store.dispatch(receivePage({...shortPage, references: []}));
    });

    expect(() => component.root.findByType(LoaderWrapper)).toThrow();
  });

  it('renders a loader while the selected section launches', () => {
    store.dispatch(setSelectedSection(sectionWithAssessment));

    const component = renderer.create(render());

    expect(() => component.root.findByType(Filters)).not.toThrow();
    expect(() => component.root.findByType(LoaderWrapper)).not.toThrow();
    expect(component.root.findAllByType('iframe')).toHaveLength(0);
  });

  it('renders the launch in a frame', () => {
    store.dispatch(setSelectedSection(sectionWithAssessment));

    const component = renderer.create(render());

    act(() => {
      store.dispatch(receivePracticeLaunch({ launchUrl: 'https://launch/url', sectionId: sectionWithAssessment.id }));
    });

    const frame = component.root.findByType('iframe');
    expect(frame.props.src).toEqual('https://launch/url');
    expect(frame.props.title).toEqual(splitTitleParts(sectionWithAssessment.title).join(' ').trim());
    expect(() => component.root.findByType(LoaderWrapper)).toThrow();
    expect(() => component.root.findByType(Filters)).not.toThrow();
  });

  it('renders a loader again when another section is selected', () => {
    store.dispatch(setSelectedSection(sectionWithAssessment));
    store.dispatch(receivePracticeLaunch({ launchUrl: 'https://launch/url', sectionId: sectionWithAssessment.id }));

    const component = renderer.create(render());

    act(() => {
      store.dispatch(setSelectedSection(lastSectionWithAssessment));
    });

    expect(component.root.findAllByType('iframe')).toHaveLength(0);
    expect(() => component.root.findByType(LoaderWrapper)).not.toThrow();
  });

  it('renders an error when the launch fails', () => {
    store.dispatch(setSelectedSection(sectionWithAssessment));
    store.dispatch(receivePracticeLaunchError({ sectionId: sectionWithAssessment.id }));

    const component = renderer.create(render());

    expect(component.root.findByProps({ role: 'alert' })).toBeDefined();
    expect(() => component.root.findByType(SectionTitle)).not.toThrow();
    expect(component.root.findAllByType('iframe')).toHaveLength(0);
  });

  it('renders the empty screen with the next section for a section without an assessment', () => {
    store.dispatch(setSelectedSection(sectionWithoutAssessment));

    const component = renderer.create(render());

    expect(() => component.root.findByType(EmptyScreenStatus)).not.toThrow();
    expect(component.root.findByType(EmptyScreen).props.nextSection).toEqual(lastSectionWithAssessment);
    expect(() => component.root.findByType(SectionTitle)).not.toThrow();
    expect(() => component.root.findByType(LoaderWrapper)).toThrow();
  });

  it('renders only the empty status when there is no next section', () => {
    store.dispatch(receivePracticeQuestionsSummary({
      assessmentIds: { [sectionWithAssessment.id]: 'assessment-1' },
      bookId: book.id,
    }));
    store.dispatch(setSelectedSection(lastSectionWithAssessment));

    const component = renderer.create(render());

    expect(() => component.root.findByType(EmptyScreenStatus)).not.toThrow();
    expect(() => component.root.findByType(EmptyScreen)).toThrow();
  });

  describe('unhandled escape from the launch', () => {
    const launchUrl = 'https://assessments.example/launch-assessment/assessment-1?t=token';

    const renderReadyLaunch = () => {
      store.dispatch(setSelectedSection(sectionWithAssessment));
      store.dispatch(receivePracticeLaunch({ launchUrl, sectionId: sectionWithAssessment.id }));
      const { node, unmount } = renderToDom(render());
      const frame = assertNotNull(node.querySelector('iframe'), 'frame should render');
      return { frame, unmount };
    };

    const postFromFrame = (source: any, data: any, origin = 'https://assessments.example') => {
      ReactTestUtils.act(() => {
        assertWindow().dispatchEvent(new (assertWindow() as any).MessageEvent('message', { data, origin, source }));
      });
    };

    it('closes when the frame reports an unhandled escape', () => {
      const { frame, unmount } = renderReadyLaunch();

      postFromFrame(frame.contentWindow, { type: 'UnhandledEscape' });

      expect(onUnhandledEscape).toHaveBeenCalledTimes(1);
      unmount();
    });

    it('ignores other messages, origins, and sources', () => {
      const { frame, unmount } = renderReadyLaunch();

      postFromFrame(frame.contentWindow, { type: 'TextSizeUpdate' });
      postFromFrame(frame.contentWindow, { type: 'UnhandledEscape' }, 'https://evil.example');
      postFromFrame(assertWindow(), { type: 'UnhandledEscape' });

      expect(onUnhandledEscape).not.toHaveBeenCalled();
      unmount();
    });

    it('stops listening once the frame is gone', () => {
      const { frame, unmount } = renderReadyLaunch();
      const contentWindow = frame.contentWindow;
      unmount();

      postFromFrame(contentWindow, { type: 'UnhandledEscape' });

      expect(onUnhandledEscape).not.toHaveBeenCalled();
    });
  });
});
