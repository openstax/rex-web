import { Reducer } from 'redux';
import { getType } from 'typesafe-actions';
import { AnyAction } from '../types';
import { receiveAssessmentsApiUrl } from './actions';
import { State } from './types';

export const initialState: State = {
  assessmentsApiUrl: null,
};

const reducer: Reducer<State, AnyAction> = (state = initialState, action) => {
  switch (action.type) {
    case getType(receiveAssessmentsApiUrl):
      return state.assessmentsApiUrl === action.payload ? state : {...state, assessmentsApiUrl: action.payload};
    default:
      return state;
  }
};

export default reducer;
