import Sentry from '../../../../helpers/Sentry';
import createTestServices from '../../../../test/createTestServices';
import createTestStore from '../../../../test/createTestStore';
import { MiddlewareAPI } from '../../../types';
import { migrateHighlightLocation } from '../actions';
import { hookBody } from './migrateHighlightLocation';

jest.mock('../../../../helpers/Sentry');

describe('migrateHighlightLocation', () => {
  let helpers: ReturnType<typeof createTestServices> & MiddlewareAPI;
  let hook: ReturnType<typeof hookBody>;
  const locationStrategies = [{type: 'XpathRangeSelectorV2'}];

  beforeEach(() => {
    const store = createTestStore();
    helpers = {
      ...createTestServices(),
      dispatch: store.dispatch,
      getState: store.getState,
    };
    hook = hookBody(helpers);
  });

  it('saves only the new location', async() => {
    const updateHighlight = jest.spyOn(helpers.highlightClient, 'updateHighlight')
      .mockResolvedValue({} as Awaited<ReturnType<typeof helpers.highlightClient.updateHighlight>>);

    await hook(migrateHighlightLocation({id: 'asdf', locationStrategies}));

    expect(updateHighlight).toHaveBeenCalledWith({highlight: {locationStrategies}, id: 'asdf'});
  });

  it('reports a failed save as a warning without throwing', async() => {
    const error = new Error('failed');
    jest.spyOn(helpers.highlightClient, 'updateHighlight').mockRejectedValue(error);

    await hook(migrateHighlightLocation({id: 'asdf', locationStrategies}));

    expect(Sentry.captureException).toHaveBeenCalledWith(error, 'warning');
  });
});
