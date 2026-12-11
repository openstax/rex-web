import { Reducer } from 'redux';
import { getType } from 'typesafe-actions';
import { AnyAction } from '../../types';
import * as actions from './actions';
import { State } from './types';

export const initialState: State = {
  launch: { status: 'idle' },
  selectedSection: null,
  summary: null,
  summaryRequestedFor: null,
};

// navigating within the book changes nothing here: opening the popup matches the selection to the page and
// launches it, closing it resets the launch. changing books resets the whole content state.
const reducer: Reducer<State, AnyAction> = (state = initialState, action): State => {
  switch (action.type) {
    case getType(actions.requestPracticeQuestionsSummary):
      return {...state, summaryRequestedFor: action.payload};
    case getType(actions.receivePracticeQuestionsSummaryError):
      // let a later trigger search again
      return state.summaryRequestedFor === action.payload ? {...state, summaryRequestedFor: null} : state;
    case getType(actions.receivePracticeQuestionsSummary):
      return {...state, summary: action.payload, summaryRequestedFor: null};
    case getType(actions.setSelectedSection):
      return {...state, launch: { status: 'idle' }, selectedSection: action.payload};
    case getType(actions.requestPracticeLaunch):
      // a new object for every request, so the launch hook can tell a superseded launch's result
      return state.selectedSection?.id === action.payload.sectionId
        ? {...state, launch: { status: 'loading' }}
        : state;
    case getType(actions.resetPracticeLaunch):
      return state.launch.status === 'idle' ? state : {...state, launch: { status: 'idle' }};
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
