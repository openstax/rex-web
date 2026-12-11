import { Reducer } from 'redux';
import { getType } from 'typesafe-actions';
import { AnyAction } from '../../types';
import * as actions from './actions';
import { State } from './types';
import { getSectionAssessmentId } from './utils';

export const initialState: State = {
  launch: { status: 'idle' },
  selectedSection: null,
  summary: null,
  summaryRequestedFor: null,
};

// navigating within the book changes nothing here, opening the popup matches the selection to the page.
// changing books resets the whole content state.
const reducer: Reducer<State, AnyAction> = (state = initialState, action): State => {
  switch (action.type) {
    case getType(actions.requestPracticeQuestionsSummary):
      return {...state, summaryRequestedFor: action.payload};
    case getType(actions.receivePracticeQuestionsSummaryError):
      // let a later trigger search again
      return state.summaryRequestedFor === action.payload ? {...state, summaryRequestedFor: null} : state;
    case getType(actions.receivePracticeQuestionsSummary):
      return {...state, summary: action.payload, summaryRequestedFor: null};
    case getType(actions.setSelectedSection): {
      const section = action.payload;
      // the launch hook starts loading sections that have an assessment, sections without one show the empty screen
      const hasAssessment = Boolean(section && state.summary && getSectionAssessmentId(state.summary, section.id));
      return {
        ...state,
        launch: hasAssessment ? { status: 'loading' } : { status: 'idle' },
        selectedSection: section,
      };
    }
    case getType(actions.receivePracticeLaunch):
      // ignore launches for a section that is no longer selected
      return state.selectedSection?.id === action.payload.sectionId
        ? {...state, launch: { status: 'ready' }}
        : state;
    case getType(actions.receivePracticeLaunchError):
      return state.selectedSection?.id === action.payload.sectionId
        ? {...state, launch: { status: 'error' }}
        : state;
    default:
      return state;
  }
};

export default reducer;
