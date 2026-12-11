import Sentry from '../../../../helpers/Sentry';
import { SessionExpiredError } from '../../../errors/applicationErrors';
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
  requestPracticeLaunch,
  setSelectedSection,
} from '../actions';
import * as pqSelectors from '../selectors';
import { launchHookBody, requestSelectedSectionLaunch } from './launchPracticeQuestions';

const section = { id: 'section-id', title: 'section' } as LinkedArchiveTreeSection;
const user = {
  firstName: 'test', isNotGdprLocation: true, lastName: 'test', source: 'accounts' as const, uuid: 'some_uuid',
};

describe('practice question launches', () => {
  let store: Store;
  let dispatch: jest.SpyInstance;
  let helpers: ReturnType<typeof createTestServices> & MiddlewareAPI;
  let launchEmbed: jest.SpyInstance;

  const setup = ({ withUser = true } = {}) => {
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
    if (withUser) {
      store.dispatch(receiveUser(user));
    }

    dispatch = jest.spyOn(helpers, 'dispatch');
  };

  beforeEach(() => setup());

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('requestSelectedSectionLaunch', () => {
    beforeEach(() => {
      jest.spyOn(pqSelectors, 'isPracticeQuestionsOpen').mockReturnValue(true);
    });

    it('requests a launch of the selected section', () => {
      store.dispatch(setSelectedSection(section));

      requestSelectedSectionLaunch(helpers);

      expect(dispatch).toHaveBeenCalledWith(requestPracticeLaunch({ sectionId: section.id }));
    });

    it('does not launch while the popup is closed', () => {
      jest.spyOn(pqSelectors, 'isPracticeQuestionsOpen').mockReturnValue(false);
      store.dispatch(setSelectedSection(section));

      requestSelectedSectionLaunch(helpers);

      expect(dispatch).not.toHaveBeenCalled();
    });

    it('waits for a user', () => {
      setup({ withUser: false });
      store.dispatch(setSelectedSection(section));

      requestSelectedSectionLaunch(helpers);

      expect(dispatch).not.toHaveBeenCalled();
    });

    it('does not request a launch for a section without an assessment', () => {
      store.dispatch(setSelectedSection({ id: 'other-section', title: 'other' } as LinkedArchiveTreeSection));

      requestSelectedSectionLaunch(helpers);

      expect(dispatch).not.toHaveBeenCalled();
    });

    it('does not request another launch once one is under way', () => {
      store.dispatch(setSelectedSection(section));
      store.dispatch(requestPracticeLaunch({ sectionId: section.id }));

      requestSelectedSectionLaunch(helpers);

      expect(dispatch).not.toHaveBeenCalled();
    });
  });

  describe('launchHookBody', () => {
    const launch = () => launchHookBody(helpers)(requestPracticeLaunch({ sectionId: section.id }));

    beforeEach(() => {
      store.dispatch(setSelectedSection(section));
      store.dispatch(requestPracticeLaunch({ sectionId: section.id }));
    });

    it('launches the selected section\'s assessment for the book', async() => {
      await launch();

      expect(launchEmbed).toHaveBeenCalledWith('/apps/assessments', {
        assessmentId: 'assessment-id',
        bookId: book.id,
        options: { unlimited_attempts: true },
        platform: 'rex',
        registrationScope: book.id,
      });
      expect(dispatch).toHaveBeenCalledWith(receivePracticeLaunch({ sectionId: section.id }));
    });

    it('reports launch failures', async() => {
      const error = new Error('nope');
      launchEmbed.mockRejectedValue(error);

      await launch();

      expect(Sentry.captureException).toHaveBeenCalledWith(error);
      expect(dispatch).toHaveBeenCalledWith(receivePracticeLaunchError({ expired: false, sectionId: section.id }));
    });

    it('reports an expired session as expired, without reporting it to Sentry', async() => {
      const error = new SessionExpiredError();
      launchEmbed.mockRejectedValue(error);

      await launch();

      expect(Sentry.captureException).not.toHaveBeenCalledWith(error);
      expect(dispatch).toHaveBeenCalledWith(receivePracticeLaunchError({ expired: true, sectionId: section.id }));
    });

    it('does not launch a request for a section that is no longer selected', async() => {
      store.dispatch(setSelectedSection({ id: 'other-section', title: 'other' } as LinkedArchiveTreeSection));

      await launch();

      expect(launchEmbed).not.toHaveBeenCalled();
    });

    it('does not launch once the launch isn\'t loading', async() => {
      store.dispatch(receivePracticeLaunch({ sectionId: section.id }));

      await launch();

      expect(launchEmbed).not.toHaveBeenCalled();
    });

    it('ignores the result of a launch that was superseded while it loaded', async() => {
      launchEmbed.mockImplementation(async() => {
        // eg the popup was closed and reopened, which requests a new launch
        store.dispatch(requestPracticeLaunch({ sectionId: section.id }));
        throw new Error('slow failure');
      });

      await launch();

      expect(dispatch).not.toHaveBeenCalledWith(receivePracticeLaunchError({ sectionId: section.id }));
      expect(store.getState().content.practiceQuestions.launch).toEqual({ status: 'loading' });
    });

    it('ignores a successful launch that was superseded while it loaded', async() => {
      launchEmbed.mockImplementation(async() => {
        store.dispatch(requestPracticeLaunch({ sectionId: section.id }));
        return { launchUrl: 'https://launch/stale', token: 'token' };
      });

      await launch();

      expect(dispatch).not.toHaveBeenCalledWith(receivePracticeLaunch(expect.anything()));
      expect(store.getState().content.practiceQuestions.launch).toEqual({ status: 'loading' });
    });
  });
});
