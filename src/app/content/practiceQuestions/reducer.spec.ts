import { content } from '../../content/routes';
import { locationChange } from '../../navigation/actions';
import { assertWindow } from '../../utils';
import { LinkedArchiveTreeSection } from '../types';
import * as actions from './actions';
import reducer, { initialState } from './reducer';
import { State } from './types';

const section = { id: 'section-id', title: 'some title' } as LinkedArchiveTreeSection;
const otherSection = { id: 'other-section-id', title: 'other title' } as LinkedArchiveTreeSection;
const summary = { assessmentIds: { 'section-id': 'assessment-id' }, bookId: 'book-id' };

describe('practice questions reducer', () => {
  it('reduces locationChange', () => {
    const state: State = {
      ...initialState,
      assessmentsApiUrl: '/assessments',
      launch: { launchUrl: 'https://launch', status: 'ready' },
      selectedSection: section,
      summary,
    };

    const newState = reducer(state, locationChange({
      action: 'PUSH',
      location: {
        ...assertWindow().location,
        pathname: '/books/book-slug-1/pages/doesnotmatter',
        state: {},
      },
      match: {
        params: {
          book: { slug: 'book' },
          page: { slug: 'page' },
        },
        route: content,
      },
    } as any));

    expect(newState).toEqual({
      ...initialState,
      assessmentsApiUrl: '/assessments',
      summary,
    });
  });

  it('reduces receiveAssessmentsApiUrl', () => {
    const state = reducer(initialState, actions.receiveAssessmentsApiUrl('/assessments'));
    expect(state.assessmentsApiUrl).toEqual('/assessments');
    expect(reducer(state, actions.receiveAssessmentsApiUrl('/assessments'))).toBe(state);
  });

  it('reduces receivePracticeQuestionsSummary', () => {
    expect(reducer(initialState, actions.receivePracticeQuestionsSummary(summary)).summary).toEqual(summary);
  });

  describe('setSelectedSection', () => {
    it('starts loading the launch for a section with an assessment', () => {
      const state = reducer({ ...initialState, summary }, actions.setSelectedSection(section));
      expect(state.selectedSection).toBe(section);
      expect(state.launch).toEqual({ status: 'loading' });
    });

    it('does not load a launch for a section without an assessment', () => {
      const state = reducer(
        { ...initialState, launch: { status: 'error' }, summary },
        actions.setSelectedSection(otherSection)
      );
      expect(state.selectedSection).toBe(otherSection);
      expect(state.launch).toEqual({ status: 'idle' });
    });

    it('does not load a launch without a summary or section', () => {
      expect(reducer(initialState, actions.setSelectedSection(section)).launch).toEqual({ status: 'idle' });
      expect(reducer({ ...initialState, summary }, actions.setSelectedSection(null)).launch)
        .toEqual({ status: 'idle' });
    });
  });

  describe('launch results', () => {
    const loadingState: State = { ...initialState, launch: { status: 'loading' }, selectedSection: section, summary };

    it('reduces receivePracticeLaunch for the selected section', () => {
      const state = reducer(loadingState, actions.receivePracticeLaunch({
        launchUrl: 'https://launch', sectionId: section.id,
      }));
      expect(state.launch).toEqual({ launchUrl: 'https://launch', status: 'ready' });
    });

    it('reduces receivePracticeLaunchError for the selected section', () => {
      const state = reducer(loadingState, actions.receivePracticeLaunchError({ sectionId: section.id }));
      expect(state.launch).toEqual({ status: 'error' });
    });

    it('ignores results for a section that is no longer selected', () => {
      expect(reducer(loadingState, actions.receivePracticeLaunch({
        launchUrl: 'https://launch', sectionId: otherSection.id,
      }))).toBe(loadingState);
      expect(reducer(loadingState, actions.receivePracticeLaunchError({ sectionId: otherSection.id })))
        .toBe(loadingState);
    });
  });
});
