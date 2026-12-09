import { Reducer } from 'redux';
import { getType } from 'typesafe-actions';
import { locationChange } from '../../navigation/actions';
import { AnyAction } from '../../types';
import * as actions from './actions';
import { State } from './types';
import { getSectionAssessmentId } from './utils';

export const initialState: State = {
  assessmentsApiUrl: null,
  launch: { status: 'idle' },
  selectedSection: null,
  summary: null,
};

const reducer: Reducer<State, AnyAction> = (state = initialState, action): State => {
  switch (action.type) {
    case getType(locationChange):
      return {
        ...state,
        launch: { status: 'idle' },
        selectedSection: null,
      };
    case getType(actions.receiveAssessmentsApiUrl):
      return state.assessmentsApiUrl === action.payload ? state : {...state, assessmentsApiUrl: action.payload};
    case getType(actions.receivePracticeQuestionsSummary):
      return {...state, summary: action.payload};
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
        ? {...state, launch: { launchUrl: action.payload.launchUrl, status: 'ready' }}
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
