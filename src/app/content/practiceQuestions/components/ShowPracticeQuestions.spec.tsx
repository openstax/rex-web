import React from 'react';
import ReactTestUtils from 'react-dom/test-utils';
import renderer, { act } from 'react-test-renderer';
import createTestServices from '../../../../test/createTestServices';
import createTestStore from '../../../../test/createTestStore';
import { book, shortPage } from '../../../../test/mocks/archiveLoader';
import { renderToDom } from '../../../../test/reactutils';
import TestContainer from '../../../../test/TestContainer';
import { Store } from '../../../types';
import { assertDefined, assertNotNull, assertWindow } from '../../../utils';
import { receiveBook, receivePage } from '../../actions';
import { content } from '../../routes';
import * as contentSelectors from '../../selectors';
import LoaderWrapper from '../../styles/LoaderWrapper';
import { LinkedArchiveTreeSection } from '../../types';
import { findArchiveTreeNodeById, splitTitleParts } from '../../utils/archiveTreeUtils';
import {
  receivePracticeLaunch,
  receivePracticeLaunchError,
  requestPracticeLaunch,
  receivePracticeQuestionsSummary,
  setSelectedSection,
} from '../actions';
import { getSectionAssessmentId } from '../utils';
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
  let services: ReturnType<typeof createTestServices>;
  let render: () => JSX.Element;
  let receiveLaunch: (section: LinkedArchiveTreeSection, launchUrl?: string) => void;
  let onUnhandledEscape: jest.Mock;
  let dialogRef: React.RefObject<any>;
  let launchUrls: Map<string, string>;
  let sectionWithAssessment: LinkedArchiveTreeSection;
  let sectionWithoutAssessment: LinkedArchiveTreeSection;
  let lastSectionWithAssessment: LinkedArchiveTreeSection;

  beforeEach(() => {
    store = createTestStore();
    onUnhandledEscape = jest.fn();
    dialogRef = React.createRef();
    services = createTestServices();
    launchUrls = new Map();
    jest.spyOn(services.assessmentsClient, 'cachedLaunchUrl').mockImplementation((id) => launchUrls.get(id));
    // what a launch does: request it, the client caches the url for the section's assessment, then it's ready
    receiveLaunch = (section, launchUrl = 'https://launch/url') => {
      const summary = assertNotNull(store.getState().content.practiceQuestions.summary, 'summary should be loaded');
      store.dispatch(requestPracticeLaunch({ sectionId: section.id }));
      launchUrls.set(
        assertDefined(getSectionAssessmentId(summary, section.id), 'section should have an assessment'),
        launchUrl
      );
      store.dispatch(receivePracticeLaunch({ sectionId: section.id }));
    };
    render = () => <TestContainer services={services} store={store}>
      <ShowPracticeQuestions dialogRef={dialogRef} onUnhandledEscape={onUnhandledEscape} />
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

  describe('on a page that wasn\'t found', () => {
    beforeEach(() => {
      store = createTestStore();
      store.dispatch(receiveBook(book));
      store.dispatch(receivePracticeQuestionsSummary({
        assessmentIds: { [sectionWithAssessment.id]: 'assessment-1' },
        bookId: book.id,
      }));
      jest.spyOn(contentSelectors, 'pageNotFound').mockReturnValue(true);
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('renders the empty status instead of a loader', () => {
      const component = renderer.create(render());

      expect(() => component.root.findByType(LoaderWrapper)).toThrow();
      expect(() => component.root.findByType(EmptyScreenStatus)).not.toThrow();
    });

    it('renders the launch of a section selected from the filters', () => {
      store.dispatch(setSelectedSection(sectionWithAssessment));
      receiveLaunch(sectionWithAssessment, 'https://launch/url');

      const component = renderer.create(render());

      expect(component.root.findByType('iframe').props.src).toEqual('https://launch/url');
    });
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
      receiveLaunch(sectionWithAssessment, 'https://launch/url');
    });

    const frame = component.root.findByType('iframe');
    expect(frame.props.src).toEqual('https://launch/url');
    expect(frame.props.title)
      .toEqual(`Practice questions: ${splitTitleParts(sectionWithAssessment.title).join(' ').trim()}`);
    expect(() => component.root.findByType(LoaderWrapper)).toThrow();
    expect(() => component.root.findByType(Filters)).not.toThrow();
  });

  it('renders a loader again when another section is selected', () => {
    store.dispatch(setSelectedSection(sectionWithAssessment));
    receiveLaunch(sectionWithAssessment, 'https://launch/url');

    const component = renderer.create(render());

    act(() => {
      store.dispatch(setSelectedSection(lastSectionWithAssessment));
    });

    expect(component.root.findAllByType('iframe')).toHaveLength(0);
    expect(() => component.root.findByType(LoaderWrapper)).not.toThrow();
  });

  it('renders the new launch when the same section is launched again', () => {
    store.dispatch(setSelectedSection(sectionWithAssessment));
    receiveLaunch(sectionWithAssessment, 'https://launch/first');

    const component = renderer.create(render());
    expect(component.root.findByType('iframe').props.src).toEqual('https://launch/first');

    // eg the popup reopening: a new request starts loading, and ready re-renders with the new cached url
    act(() => {
      store.dispatch(requestPracticeLaunch({ sectionId: sectionWithAssessment.id }));
    });
    expect(component.root.findAllByType('iframe')).toHaveLength(0);

    act(() => {
      receiveLaunch(sectionWithAssessment, 'https://launch/second');
    });
    expect(component.root.findByType('iframe').props.src).toEqual('https://launch/second');
  });

  it('keeps the frame\'s url when the cache changes without a new launch', () => {
    store.dispatch(setSelectedSection(sectionWithAssessment));
    receiveLaunch(sectionWithAssessment, 'https://launch/current');

    const component = renderer.create(render());

    // eg a superseded launch of the same assessment finishing late
    launchUrls.set('assessment-1', 'https://launch/superseded');
    act(() => {
      component.update(render());
    });

    expect(component.root.findByType('iframe').props.src).toEqual('https://launch/current');
  });

  it('renders an error when the launch is ready without a cached url', () => {
    store.dispatch(setSelectedSection(sectionWithAssessment));
    store.dispatch(receivePracticeLaunch({ sectionId: sectionWithAssessment.id }));

    const component = renderer.create(render());

    expect(component.root.findByProps({ role: 'alert' })).toBeDefined();
    expect(component.root.findAllByType('iframe')).toHaveLength(0);
  });

  it('renders an error when the launch fails', () => {
    store.dispatch(setSelectedSection(sectionWithAssessment));
    store.dispatch(receivePracticeLaunchError({ sectionId: sectionWithAssessment.id }));

    const component = renderer.create(render());

    expect(component.root.findByProps({ role: 'alert' })).toBeDefined();
    expect(() => component.root.findByType(SectionTitle)).not.toThrow();
    expect(component.root.findAllByType('iframe')).toHaveLength(0);
  });

  it('renders an expired message when the session\'s launch token expired', () => {
    store.dispatch(setSelectedSection(sectionWithAssessment));
    store.dispatch(receivePracticeLaunchError({ expired: true, sectionId: sectionWithAssessment.id }));

    const component = renderer.create(render());

    const alert = component.root.findByProps({ role: 'alert' });
    expect(alert.findByProps({ className: 'show-practice-questions-error' }).children)
      .toEqual(['Your session has expired.']);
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
      receiveLaunch(sectionWithAssessment, launchUrl);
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

  describe('tabbing past the launch', () => {
    const renderInDialog = () => {
      store.dispatch(setSelectedSection(sectionWithAssessment));
      receiveLaunch(sectionWithAssessment, 'https://launch/url');
      const { root, unmount } = renderToDom(<div role='dialog' ref={dialogRef}>
        <button data-testid='close'>close</button>
        {render()}
      </div>);
      const sentinel = assertNotNull(
        root.querySelector('[data-testid="practice-questions-frame-end"]'), 'sentinel should render'
      ) as any;
      const frame = assertNotNull(root.querySelector('iframe'), 'frame should render') as any;
      const close = assertNotNull(root.querySelector('[data-testid="close"]'), 'close should render') as any;
      return { close, frame, sentinel, unmount };
    };

    it('wraps to the dialog\'s first control when focus leaves the frame', () => {
      const { close, sentinel, unmount } = renderInDialog();

      ReactTestUtils.Simulate.focus(sentinel, { relatedTarget: null } as any);

      expect(assertWindow().document.activeElement).toBe(close);
      unmount();
    });

    it('wraps to the dialog\'s first control when focus comes from the frame element', () => {
      const { close, frame, sentinel, unmount } = renderInDialog();

      ReactTestUtils.Simulate.focus(sentinel, { relatedTarget: frame } as any);

      expect(assertWindow().document.activeElement).toBe(close);
      unmount();
    });

    it('moves to the frame\'s last control when the trap wraps shift+tab to it', () => {
      const { close, frame, sentinel, unmount } = renderInDialog();
      const postMessage = jest.spyOn(frame.contentWindow, 'postMessage').mockImplementation(() => undefined);

      ReactTestUtils.Simulate.focus(sentinel, { relatedTarget: close } as any);

      expect(assertWindow().document.activeElement).toBe(frame);
      expect(postMessage).toHaveBeenCalledWith({ position: 'last', type: 'FocusPlacement' }, 'https://launch');
      unmount();
    });

    it('does nothing without a dialog element', () => {
      store.dispatch(setSelectedSection(sectionWithAssessment));
      receiveLaunch(sectionWithAssessment, 'https://launch/url');
      const { root, unmount } = renderToDom(render());
      const sentinel = assertNotNull(
        root.querySelector('[data-testid="practice-questions-frame-end"]'), 'sentinel should render'
      ) as any;

      expect(() => ReactTestUtils.Simulate.focus(sentinel, { relatedTarget: null } as any)).not.toThrow();
      unmount();
    });
  });
});
