import { ActionHookBody, AppState } from '../../types';
import { assertWindow } from '../../utils';
import { receivePage, receivePageNotFoundId } from '../actions';
import * as select from '../selectors';
import { Book, Page } from '../types';
import * as archiveTreeUtils from '../utils/archiveTreeUtils';

const getContentMetadata = (book: Book, page: Page) => ({
  contentId: page.id,
  contentIndex: archiveTreeUtils.getPageIndex(book.tree, page.id),
  contentVersion: book.contentVersion,
  contextVersion: book.archiveVersion,
  scopeId: book.id,
});

// The analytics helper adds this to its event capture events.
// Pushing null when no page is shown stops the helper from reporting the previous page.
export const pushContentMetadata = (state: AppState) => {
  const book = select.book(state);
  const page = select.page(state);

  assertWindow().dataLayer.push({'os.content_metadata': book && page ? getContentMetadata(book, page) : null});
};

const hookBody: ActionHookBody<typeof receivePage | typeof receivePageNotFoundId> = ({getState}) => () => {
  if (typeof(window) === 'undefined') {
    return;
  }

  pushContentMetadata(getState());
};

export default hookBody;
