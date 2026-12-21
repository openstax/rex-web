import Sentry from '../../../../helpers/Sentry';
import createTestServices from '../../../../test/createTestServices';
import createTestStore from '../../../../test/createTestStore';
import { book, shortPage } from '../../../../test/mocks/archiveLoader';
import { mockCmsBook } from '../../../../test/mocks/osWebLoader';
import { receiveFeatureFlags } from '../../../featureFlags/actions';
import { locationChange } from '../../../navigation/actions';
import { MiddlewareAPI, Store } from '../../../types';
import { assertWindow } from '../../../utils';
import { receiveBook, receivePage } from '../../actions';
import { practiceQuestionsFeatureFlag } from '../../constants';
import { content } from '../../routes';
import { LinkedArchiveTreeSection } from '../../types';
import { formatBookData } from '../../utils';
import * as archiveTreeUtils from '../../utils/archiveTreeUtils';
import { receiveUser } from '../../../auth/actions';
import { receiveAssessmentsApiUrl } from '../../../environmentConfigs/actions';
import {
  receivePracticeLaunch,
  receivePracticeQuestionsSummary,
  requestPracticeLaunch,
  resetPracticeLaunch,
  setSelectedSection,
} from '../actions';
import * as pqSelectors from '../selectors';
import { PracticeQuestionsSummary } from '../types';

const assessmentsApiUrl = '/apps/assessments';
const user = {
  firstName: 'test', isNotGdprLocation: true, lastName: 'test', source: 'accounts' as const, uuid: 'some_uuid',
};
const searchResults = [
  { id: 'assessment-id', topics: { [`https://openstax.org/orn/book:page/${book.id}:${shortPage.id}`]: 'practice' } },
];

describe('locationChange', () => {
  let store: Store;
  let dispatch: jest.SpyInstance;
  let helpers: ReturnType<typeof createTestServices> & MiddlewareAPI;
  let hook: ReturnType<typeof import ('./locationChange').default>;
  let mockSummaryResponse: PracticeQuestionsSummary;

  beforeEach(() => {
    store = createTestStore();

    helpers = {
      ...createTestServices(),
      dispatch: store.dispatch,
      getState: store.getState,
    };

    mockSummaryResponse = {
      assessmentIds: { [shortPage.id]: 'assessment-id' },
      bookId: book.id,
    };
    store.dispatch(receiveAssessmentsApiUrl(assessmentsApiUrl));

    dispatch = jest.spyOn(helpers, 'dispatch');

    hook = (require('./locationChange').default)(helpers);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('fetches practice questions and sets selected section on locationChange', async() => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...shortPage, references: []}));
    store.dispatch(receiveFeatureFlags([practiceQuestionsFeatureFlag]));

    const getSummary = jest.spyOn(helpers.assessmentsClient, 'searchPublicAssessments')
      .mockResolvedValue(searchResults);
    jest.spyOn(pqSelectors, 'isPracticeQuestionsOpen').mockReturnValue(true);

    await hook();

    const section = archiveTreeUtils.findArchiveTreeNodeById(book.tree, shortPage.id) as LinkedArchiveTreeSection;

    expect(getSummary).toHaveBeenCalled();
    expect(dispatch).toHaveBeenCalledWith(receivePracticeQuestionsSummary(mockSummaryResponse));
    expect(dispatch).toHaveBeenCalledWith(setSelectedSection(section));
  });

  it('noops on locationChange if feature flag is not present', async() => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...shortPage, references: []}));

    const getSummary = jest.spyOn(helpers.assessmentsClient, 'searchPublicAssessments')
      .mockResolvedValue(searchResults);
    await hook();

    const section = archiveTreeUtils.findArchiveTreeNodeById(book.tree, shortPage.id) as LinkedArchiveTreeSection;

    expect(getSummary).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalledWith(receivePracticeQuestionsSummary(mockSummaryResponse));
    expect(dispatch).not.toHaveBeenCalledWith(setSelectedSection(section));
  });

  it('noops on locationChange if book and page is not loaded', async() => {
    store.dispatch(receiveFeatureFlags([practiceQuestionsFeatureFlag]));

    const getSummary = jest.spyOn(helpers.assessmentsClient, 'searchPublicAssessments')
      .mockResolvedValue(searchResults);
    jest.spyOn(pqSelectors, 'isPracticeQuestionsOpen').mockReturnValue(true);

    await hook();

    const section = archiveTreeUtils.findArchiveTreeNodeById(book.tree, shortPage.id) as LinkedArchiveTreeSection;

    expect(getSummary).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalledWith(receivePracticeQuestionsSummary(mockSummaryResponse));
    expect(dispatch).not.toHaveBeenCalledWith(setSelectedSection(section));
  });

  it('only sets selected sections if summary is already loaded', async() => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...shortPage, references: []}));
    store.dispatch(receiveFeatureFlags([practiceQuestionsFeatureFlag]));
    store.dispatch(receivePracticeQuestionsSummary({ assessmentIds: { asd: 'a' }, bookId: book.id }));

    const getSummary = jest.spyOn(helpers.assessmentsClient, 'searchPublicAssessments')
      .mockResolvedValue(searchResults);
    jest.spyOn(pqSelectors, 'isPracticeQuestionsOpen').mockReturnValue(true);

    await hook();

    const section = archiveTreeUtils.findArchiveTreeNodeById(book.tree, shortPage.id) as LinkedArchiveTreeSection;

    expect(getSummary).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalledWith(receivePracticeQuestionsSummary(mockSummaryResponse));
    expect(dispatch).toHaveBeenCalledWith(setSelectedSection(section));
  });

  // for test coverage
  it('doesnt set selected section if section is undefined', async() => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...shortPage, references: []}));
    store.dispatch(receiveFeatureFlags([practiceQuestionsFeatureFlag]));

    const getSummary = jest.spyOn(helpers.assessmentsClient, 'searchPublicAssessments')
      .mockResolvedValue(searchResults);
    jest.spyOn(pqSelectors, 'isPracticeQuestionsOpen').mockReturnValue(true);
    const spySection = jest.spyOn(archiveTreeUtils, 'findArchiveTreeNodeById').mockReturnValue(undefined);

    await hook();

    const section = archiveTreeUtils.findArchiveTreeNodeById(book.tree, shortPage.id) as LinkedArchiveTreeSection;

    expect(getSummary).toHaveBeenCalled();
    expect(dispatch).toHaveBeenCalledWith(receivePracticeQuestionsSummary(mockSummaryResponse));
    expect(spySection).toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalledWith(setSelectedSection(section));
  });

  it('doesnt set selected section if there are no practice questions', async() => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...shortPage, references: []}));
    store.dispatch(receiveFeatureFlags([practiceQuestionsFeatureFlag]));
    const mockSummaryResponseWithoutQuestions = { assessmentIds: {}, bookId: book.id };

    const getSummary = jest.spyOn(helpers.assessmentsClient, 'searchPublicAssessments')
      .mockResolvedValue([]);
    const spySection = jest.spyOn(archiveTreeUtils, 'findArchiveTreeNodeById');

    await hook();

    const section = archiveTreeUtils.findArchiveTreeNodeById(book.tree, shortPage.id) as LinkedArchiveTreeSection;

    expect(getSummary).toHaveBeenCalled();
    expect(dispatch).toHaveBeenCalledWith(receivePracticeQuestionsSummary(mockSummaryResponseWithoutQuestions));
    expect(spySection).toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalledWith(setSelectedSection(section));
  });

  it('doesnt set selected section if there is no modal query', async() => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...shortPage, references: []}));
    store.dispatch(receiveFeatureFlags([practiceQuestionsFeatureFlag]));

    const getSummary = jest.spyOn(helpers.assessmentsClient, 'searchPublicAssessments')
      .mockResolvedValue(searchResults);

    const spySection = jest.spyOn(archiveTreeUtils, 'findArchiveTreeNodeById');

    await hook();

    const section = archiveTreeUtils.findArchiveTreeNodeById(book.tree, shortPage.id) as LinkedArchiveTreeSection;

    expect(getSummary).toHaveBeenCalled();
    expect(dispatch).toHaveBeenCalledWith(receivePracticeQuestionsSummary(mockSummaryResponse));
    expect(spySection).toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalledWith(setSelectedSection(section));
  });

  describe('error handling', () => {
    it('call sentry on fetch failure', async() => {
      store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
      store.dispatch(receivePage({...shortPage, references: []}));
      store.dispatch(receiveFeatureFlags([practiceQuestionsFeatureFlag]));

      const mockError = new Error('asdf');

      const getSummary = jest.spyOn(helpers.assessmentsClient, 'searchPublicAssessments')
        .mockRejectedValue(mockError);

      await hook();

      expect(getSummary).toHaveBeenCalled();
      expect(Sentry.captureException).toHaveBeenCalledWith(mockError);
    });
  });
});

describe('loadPracticeQuestionsSummaryHookBody', () => {
  let store: Store;
  let dispatch: jest.SpyInstance;
  let helpers: ReturnType<typeof createTestServices> & MiddlewareAPI;
  let hookBody: ReturnType<typeof import ('./locationChange').loadPracticeQuestionsSummaryHookBody>;
  let mockSummaryResponse: PracticeQuestionsSummary;

  beforeEach(() => {
    store = createTestStore();

    helpers = {
      ...createTestServices(),
      dispatch: store.dispatch,
      getState: store.getState,
    };

    mockSummaryResponse = {
      assessmentIds: { [shortPage.id]: 'assessment-id' },
      bookId: book.id,
    };
    store.dispatch(receiveAssessmentsApiUrl(assessmentsApiUrl));

    dispatch = jest.spyOn(helpers, 'dispatch');

    hookBody = (require('./locationChange').loadPracticeQuestionsSummaryHookBody)(helpers);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('fetches pq summary when received feature flags only once', async() => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...shortPage, references: []}));
    store.dispatch(receiveFeatureFlags([practiceQuestionsFeatureFlag]));

    const getSummary = jest.spyOn(helpers.assessmentsClient, 'searchPublicAssessments')
      .mockResolvedValue(searchResults);
    jest.spyOn(pqSelectors, 'isPracticeQuestionsOpen').mockReturnValue(true);

    await hookBody();

    await hookBody();

    expect(getSummary).toHaveBeenCalledTimes(1);
    expect(dispatch).toHaveBeenCalledWith(receivePracticeQuestionsSummary(mockSummaryResponse));
  });

  it('does not select the section again if it is already selected', async() => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...shortPage, references: []}));
    store.dispatch(receiveFeatureFlags([practiceQuestionsFeatureFlag]));
    const section = archiveTreeUtils.findArchiveTreeNodeById(book.tree, shortPage.id) as LinkedArchiveTreeSection;
    store.dispatch(setSelectedSection(section));

    jest.spyOn(helpers.assessmentsClient, 'searchPublicAssessments').mockResolvedValue(searchResults);
    jest.spyOn(pqSelectors, 'isPracticeQuestionsOpen').mockReturnValue(true);

    await hookBody();

    expect(dispatch).toHaveBeenCalledWith(receivePracticeQuestionsSummary(mockSummaryResponse));
    expect(dispatch).not.toHaveBeenCalledWith(setSelectedSection(expect.anything()));
  });

  it('drops the summary if the book changed while it loaded', async() => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...shortPage, references: []}));
    store.dispatch(receiveFeatureFlags([practiceQuestionsFeatureFlag]));

    jest.spyOn(helpers.assessmentsClient, 'searchPublicAssessments').mockImplementation(async() => {
      store.dispatch(receiveBook({...formatBookData(book, mockCmsBook), id: 'other-book'}));
      return searchResults;
    });

    await hookBody();

    expect(dispatch).not.toHaveBeenCalledWith(receivePracticeQuestionsSummary(expect.anything()));
    expect(dispatch).not.toHaveBeenCalledWith(setSelectedSection(expect.anything()));
  });

  it('clears the selection on a page that isn\'t a section', async() => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...shortPage, references: []}));
    store.dispatch(receiveFeatureFlags([practiceQuestionsFeatureFlag]));
    store.dispatch(receivePracticeQuestionsSummary(mockSummaryResponse));
    store.dispatch(setSelectedSection({ id: 'asd' } as any));

    jest.spyOn(archiveTreeUtils, 'findArchiveTreeNodeById').mockReturnValue(book.tree);
    jest.spyOn(pqSelectors, 'isPracticeQuestionsOpen').mockReturnValue(true);

    await (require('./locationChange').default)(helpers)();

    expect(dispatch).toHaveBeenCalledWith(setSelectedSection(null));
  });

  it('requests a new launch when the popup opens on the selected section', async() => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...shortPage, references: []}));
    store.dispatch(receiveFeatureFlags([practiceQuestionsFeatureFlag]));
    store.dispatch(receivePracticeQuestionsSummary(mockSummaryResponse));
    store.dispatch(receiveUser(user));
    const section = archiveTreeUtils.findArchiveTreeNodeById(book.tree, shortPage.id) as LinkedArchiveTreeSection;
    store.dispatch(setSelectedSection(section));

    jest.spyOn(pqSelectors, 'isPracticeQuestionsOpen').mockReturnValue(true);

    await (require('./locationChange').default)(helpers)();

    expect(dispatch).toHaveBeenCalledWith(requestPracticeLaunch({ sectionId: section.id }));
    expect(dispatch).not.toHaveBeenCalledWith(setSelectedSection(expect.anything()));
  });

  it('resets the launch while the popup is closed, keeping the selection', async() => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...shortPage, references: []}));
    store.dispatch(receiveFeatureFlags([practiceQuestionsFeatureFlag]));
    store.dispatch(receivePracticeQuestionsSummary(mockSummaryResponse));
    const section = archiveTreeUtils.findArchiveTreeNodeById(book.tree, shortPage.id) as LinkedArchiveTreeSection;
    store.dispatch(setSelectedSection(section));
    store.dispatch(receivePracticeLaunch({ sectionId: section.id }));

    await (require('./locationChange').default)(helpers)();

    expect(dispatch).toHaveBeenCalledWith(resetPracticeLaunch());
    expect(store.getState().content.practiceQuestions.selectedSection).toBe(section);

    dispatch.mockClear();
    await (require('./locationChange').default)(helpers)();
    expect(dispatch).not.toHaveBeenCalledWith(resetPracticeLaunch());
  });

  it('keeps a successful launch for the selected section', async() => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...shortPage, references: []}));
    store.dispatch(receiveFeatureFlags([practiceQuestionsFeatureFlag]));
    store.dispatch(receivePracticeQuestionsSummary(mockSummaryResponse));
    const section = archiveTreeUtils.findArchiveTreeNodeById(book.tree, shortPage.id) as LinkedArchiveTreeSection;
    store.dispatch(setSelectedSection(section));
    store.dispatch(receivePracticeLaunch({ sectionId: section.id }));

    jest.spyOn(pqSelectors, 'isPracticeQuestionsOpen').mockReturnValue(true);

    await (require('./locationChange').default)(helpers)();

    expect(dispatch).not.toHaveBeenCalledWith(setSelectedSection(expect.anything()));
    expect(dispatch).not.toHaveBeenCalledWith(requestPracticeLaunch(expect.anything()));
  });

  it('does not search again while a search for the book is in the air', async() => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...shortPage, references: []}));
    store.dispatch(receiveFeatureFlags([practiceQuestionsFeatureFlag]));

    let resolveSearch: (results: typeof searchResults) => void = () => undefined;
    const search = jest.spyOn(helpers.assessmentsClient, 'searchPublicAssessments')
      .mockReturnValue(new Promise((resolve) => { resolveSearch = resolve; }));

    const first = hookBody();
    await hookBody();
    expect(search).toHaveBeenCalledTimes(1);

    resolveSearch(searchResults);
    await first;
    expect(dispatch).toHaveBeenCalledWith(receivePracticeQuestionsSummary(mockSummaryResponse));
  });

  it('does not search again after a search fails', async() => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...shortPage, references: []}));
    store.dispatch(receiveFeatureFlags([practiceQuestionsFeatureFlag]));

    const search = jest.spyOn(helpers.assessmentsClient, 'searchPublicAssessments')
      .mockRejectedValueOnce(new Error('nope'))
      .mockResolvedValueOnce(searchResults);

    await hookBody();
    await hookBody();

    expect(search).toHaveBeenCalledTimes(1);
    expect(dispatch).not.toHaveBeenCalledWith(receivePracticeQuestionsSummary(mockSummaryResponse));
  });

  it('keeps the assessments url and loads the new book\'s summary after changing books', async() => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...shortPage, references: []}));
    store.dispatch(receiveFeatureFlags([practiceQuestionsFeatureFlag]));
    store.dispatch(receivePracticeQuestionsSummary({ assessmentIds: { asd: 'a' }, bookId: 'old-book' }));

    store.dispatch(locationChange({
      action: 'PUSH',
      location: { ...assertWindow().location, pathname: '/books/other-book/pages/page', state: {} },
      match: { params: { book: { slug: 'other-book' }, page: { slug: 'page' } }, route: content },
    } as any));
    expect(store.getState().environmentConfigs.assessmentsApiUrl).toEqual(assessmentsApiUrl);
    expect(store.getState().content.practiceQuestions.summary).toBe(null);

    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...shortPage, references: []}));
    const search = jest.spyOn(helpers.assessmentsClient, 'searchPublicAssessments').mockResolvedValue([]);

    await hookBody();

    expect(search).toHaveBeenCalledWith(assessmentsApiUrl, expect.anything());
  });

  it('does not fetch pq summary without an assessments url', async() => {
    store = createTestStore();
    helpers = { ...helpers, dispatch: store.dispatch, getState: store.getState };
    hookBody = (require('./locationChange').loadPracticeQuestionsSummaryHookBody)(helpers);
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...shortPage, references: []}));
    store.dispatch(receiveFeatureFlags([practiceQuestionsFeatureFlag]));

    const search = jest.spyOn(helpers.assessmentsClient, 'searchPublicAssessments');

    await hookBody();

    expect(search).not.toHaveBeenCalled();
  });

  it('searches for the book\'s practice question assessments', async() => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...shortPage, references: []}));
    store.dispatch(receiveFeatureFlags([practiceQuestionsFeatureFlag]));

    const search = jest.spyOn(helpers.assessmentsClient, 'searchPublicAssessments').mockResolvedValue([]);

    await hookBody();

    expect(search).toHaveBeenCalledWith(assessmentsApiUrl, {
      assessmentType: 'practiceQuestions',
      scope: `https://openstax.org/orn/book/${book.id}`,
    });
  });

  it('fetches pq summary again for a different book', async() => {
    store.dispatch(receiveBook(formatBookData(book, mockCmsBook)));
    store.dispatch(receivePage({...shortPage, references: []}));
    store.dispatch(receiveFeatureFlags([practiceQuestionsFeatureFlag]));
    store.dispatch(receivePracticeQuestionsSummary({ assessmentIds: { asd: 'a' }, bookId: 'other-book' }));

    const search = jest.spyOn(helpers.assessmentsClient, 'searchPublicAssessments').mockResolvedValue([]);

    await hookBody();

    expect(search).toHaveBeenCalled();
  });
});
