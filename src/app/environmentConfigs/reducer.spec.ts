import { receiveAssessmentsApiUrl } from './actions';
import reducer, { initialState } from './reducer';

describe('environment configs reducer', () => {
  it('reduces receiveAssessmentsApiUrl', () => {
    const state = reducer(initialState, receiveAssessmentsApiUrl('/assessments'));
    expect(state.assessmentsApiUrl).toEqual('/assessments');
    expect(reducer(state, receiveAssessmentsApiUrl('/assessments'))).toBe(state);
  });
});
