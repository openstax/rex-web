import { createStandardAction } from 'typesafe-actions';

export const receiveAssessmentsApiUrl = createStandardAction(
  'EnvironmentConfigs/receiveAssessmentsApiUrl'
)<string>();
