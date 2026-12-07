import createTestServices from '../../../test/createTestServices';
import createTestStore from '../../../test/createTestStore';
import { book, page } from '../../../test/mocks/archiveLoader';
import { mockCmsBook } from '../../../test/mocks/osWebLoader';
import { MiddlewareAPI, Store } from '../../types';
import { assertWindow } from '../../utils/browser-assertions';
import { receiveBook, receivePage, receivePageNotFoundId } from '../actions';
import { formatBookData } from '../utils';
import { getPageIndex } from '../utils/archiveTreeUtils';
import pushContentMetadataBody from './pushContentMetadata';

const combinedBook = formatBookData(book, mockCmsBook);

describe('pushContentMetadata hook', () => {
  let store: Store;
  let hook: ReturnType<typeof pushContentMetadataBody>;

  beforeEach(() => {
    // the test setup shares one dataLayer between tests
    assertWindow().dataLayer = [];
    store = createTestStore();

    const helpers: MiddlewareAPI & ReturnType<typeof createTestServices> = {
      ...createTestServices(),
      dispatch: store.dispatch,
      getState: store.getState,
    };
    hook = pushContentMetadataBody(helpers);
  });

  it('pushes the book and page when a page is received', () => {
    const pageAction = receivePage({ ...page, references: [] });
    store.dispatch(receiveBook(combinedBook));
    store.dispatch(pageAction);

    hook(pageAction);

    expect(assertWindow().dataLayer).toEqual([{'os.content_metadata': {
      contentId: page.id,
      contentIndex: getPageIndex(combinedBook.tree, page.id),
      contentVersion: combinedBook.contentVersion,
      contextVersion: combinedBook.archiveVersion,
      scopeId: combinedBook.id,
    }}]);
  });

  it('pushes null when the page is not found', () => {
    const notFoundAction = receivePageNotFoundId('missing-page');
    store.dispatch(receiveBook(combinedBook));
    store.dispatch(receivePage({ ...page, references: [] }));
    store.dispatch(notFoundAction);

    hook(notFoundAction);

    expect(assertWindow().dataLayer).toEqual([{'os.content_metadata': null}]);
  });

  describe('outside the browser', () => {
    const globalWithWindow = global as unknown as {window?: Window};
    const windowBackup = globalWithWindow.window;

    beforeEach(() => {
      delete globalWithWindow.window;
    });

    afterEach(() => {
      globalWithWindow.window = windowBackup;
    });

    it('does nothing', () => {
      expect(() => hook(receivePage({ ...page, references: [] }))).not.toThrow();
    });
  });
});
