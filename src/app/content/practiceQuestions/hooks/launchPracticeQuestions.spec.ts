import Sentry from '../../../../helpers/Sentry';
import createTestServices from '../../../../test/createTestServices';
import createTestStore from '../../../../test/createTestStore';
import { book } from '../../../../test/mocks/archiveLoader';
import { mockCmsBook } from '../../../../test/mocks/osWebLoader';
import { receiveUser } from '../../../auth/actions';
import { MiddlewareAPI, Store } from '../../../types';
import { receiveBook } from '../../actions';
import { LinkedArchiveTreeSection } from '../../types';
import { formatBookData } from '../../utils';
import {
  receiveAssessmentsApiUrl,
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
    expect(dispatch).toHaveBeenCalledWith(receivePracticeLaunch({
      launchUrl: 'https://launch/url',
      sectionId: section.id,
    }));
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
    store.dispatch(receivePracticeLaunch({ launchUrl: 'https://launch/url', sectionId: section.id }));

    await hookBody();

    expect(launchEmbed).not.toHaveBeenCalled();
  });
});
