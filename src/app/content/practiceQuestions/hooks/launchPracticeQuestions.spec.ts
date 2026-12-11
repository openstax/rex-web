import Sentry from '../../../../helpers/Sentry';
import createTestServices from '../../../../test/createTestServices';
import createTestStore from '../../../../test/createTestStore';
import { book } from '../../../../test/mocks/archiveLoader';
import { mockCmsBook } from '../../../../test/mocks/osWebLoader';
import { receiveUser } from '../../../auth/actions';
import { receiveAssessmentsApiUrl } from '../../../environmentConfigs/actions';
import { MiddlewareAPI, Store } from '../../../types';
import { receiveBook } from '../../actions';
import { LinkedArchiveTreeSection } from '../../types';
import { formatBookData } from '../../utils';
import {
  receivePracticeLaunch,
  receivePracticeLaunchError,
  receivePracticeQuestionsSummary,
  setSelectedSection,
} from '../actions';
import { launchSelectedSectionHookBody } from './launchPracticeQuestions';

const section = { id: 'section-id', title: 'section' } as LinkedArchiveTreeSection;
const user = {
  firstName: 'test', isNotGdprLocation: true, lastName: 'test', source: 'accounts' as const, uuid: 'some_uuid',
};

describe('launchSelectedSectionHookBody', () => {
  let store: Store;
  let dispatch: jest.SpyInstance;
  let helpers: ReturnType<typeof createTestServices> & MiddlewareAPI;
  let hookBody: ReturnType<typeof launchSelectedSectionHookBody>;
  let launchEmbed: jest.SpyInstance;

  beforeEach(() => {
    store = createTestStore();
    helpers = {
      ...createTestServices(),
      dispatch: store.dispatch,
      getState: store.getState,
    };
    launchEmbed = jest.spyOn(helpers.assessmentsClient, 'launchEmbed')
      .mockResolvedValue({ launchUrl: 'https://launch/url', token: 'token' });

    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receiveAssessmentsApiUrl('/apps/assessments'));
    store.dispatch(receivePracticeQuestionsSummary({
      assessmentIds: { [section.id]: 'assessment-id' },
      bookId: book.id,
    }));
    store.dispatch(receiveUser(user));

    dispatch = jest.spyOn(helpers, 'dispatch');
    hookBody = launchSelectedSectionHookBody(helpers);
  });

  it('launches the selected section\'s assessment for the book', async() => {
    store.dispatch(setSelectedSection(section));

    await hookBody();

    expect(launchEmbed).toHaveBeenCalledWith('/apps/assessments', {
      assessmentId: 'assessment-id',
      bookId: book.id,
      options: { unlimited_attempts: true },
      platform: 'rex',
      registrationScope: book.id,
    });
    expect(helpers.assessmentsClient.getLaunchUrl('assessment-id')).toEqual('https://launch/url');
    expect(dispatch).toHaveBeenCalledWith(receivePracticeLaunch({ sectionId: section.id }));
  });

  it('reports launch failures', async() => {
    const error = new Error('nope');
    launchEmbed.mockRejectedValue(error);
    store.dispatch(setSelectedSection(section));

    await hookBody();

    expect(Sentry.captureException).toHaveBeenCalledWith(error);
    expect(dispatch).toHaveBeenCalledWith(receivePracticeLaunchError({ sectionId: section.id }));
  });

  it('waits for a user', async() => {
    store = createTestStore();
    helpers = { ...helpers, dispatch: store.dispatch, getState: store.getState };
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receiveAssessmentsApiUrl('/apps/assessments'));
    store.dispatch(receivePracticeQuestionsSummary({
      assessmentIds: { [section.id]: 'assessment-id' },
      bookId: book.id,
    }));
    store.dispatch(setSelectedSection(section));

    await launchSelectedSectionHookBody(helpers)();

    expect(launchEmbed).not.toHaveBeenCalled();
  });

  it('does not launch a section without an assessment', async() => {
    store.dispatch(setSelectedSection({ id: 'other-section', title: 'other' } as LinkedArchiveTreeSection));

    await hookBody();

    expect(launchEmbed).not.toHaveBeenCalled();
  });

  it('does not launch again once the launch isn\'t loading', async() => {
    store.dispatch(setSelectedSection(section));
    store.dispatch(receivePracticeLaunch({ sectionId: section.id }));

    await hookBody();

    expect(launchEmbed).not.toHaveBeenCalled();
  });

  it('ignores the result of a launch that was superseded while it loaded', async() => {
    store.dispatch(setSelectedSection(section));
    launchEmbed.mockImplementation(async() => {
      // eg the popup was closed and reopened, which selects the section again
      store.dispatch(setSelectedSection(section));
      throw new Error('slow failure');
    });

    await hookBody();

    expect(dispatch).not.toHaveBeenCalledWith(receivePracticeLaunchError({ sectionId: section.id }));
    expect(store.getState().content.practiceQuestions.launch).toEqual({ status: 'loading' });
  });

  it('ignores a successful launch that was superseded while it loaded', async() => {
    store.dispatch(setSelectedSection(section));
    launchEmbed.mockImplementation(async() => {
      store.dispatch(setSelectedSection(section));
      return { launchUrl: 'https://launch/stale', token: 'token' };
    });

    await hookBody();

    expect(dispatch).not.toHaveBeenCalledWith(receivePracticeLaunch(expect.anything()));
    expect(helpers.assessmentsClient.getLaunchUrl('assessment-id')).toBeUndefined();
    expect(store.getState().content.practiceQuestions.launch).toEqual({ status: 'loading' });
  });
});
