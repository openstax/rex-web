import fetch from 'node-fetch';
import portfinder from 'portfinder';
import Loadable from 'react-loadable';
import { ArchivePage, VersionedArchiveBookWithConfig } from '../../src/app/content/types';
import config from '../../src/config';
import createArchiveLoader from '../../src/gateways/createArchiveLoader';
import createBookConfigLoader from '../../src/gateways/createBookConfigLoader';
import createHighlightClient from '../../src/gateways/createHighlightClient';
import createOSWebLoader from '../../src/gateways/createOSWebLoader';
import { OSWebBook } from '../../src/gateways/createOSWebLoader';
import createAssessmentsClient from '../../src/gateways/createAssessmentsClient';
import createSearchClient from '../../src/gateways/createSearchClient';
import createImageCDNUtils from '../../src/gateways/createImageCDNUtils';
import { startServer } from '../server';
import {
  getStats,
  minuteCounter,
  prepareBookPages,
  prepareBooks,
  renderPages,
  stats
} from './contentPages';
import createRedirects from './createRedirects';
import { createDiskCache } from './fileUtils';
import renderManifest from './renderManifest';
import { renderSitemap, renderSitemapIndex } from './sitemap';
import userLoader from './stubbedUserLoader';
import { renderContentManifest } from './contentManifest';

const {
  REACT_APP_HIGHLIGHTS_URL,
  REACT_APP_OS_WEB_API_URL,
  REACT_APP_SEARCH_URL,
} = config;

let networkTime = 0;
(global as any).fetch = (...args: Parameters<typeof fetch>) => {
  const networkTimer = minuteCounter();
  return fetch(...args)
    .then((response) => {
      networkTime += networkTimer();
      return response;
    });
};

async function render() {
  await Loadable.preloadAll();
  const port = await portfinder.getPortPromise();
  const archiveLoader = createArchiveLoader({
    appPrefix: '',
    archivePrefix: `http://localhost:${port}`,
    bookCache: createDiskCache<string, VersionedArchiveBookWithConfig>('archive-books'),
    pageCache: createDiskCache<string, ArchivePage>('archive-pages'),
  });
  const osWebLoader = createOSWebLoader(`http://localhost:${port}${REACT_APP_OS_WEB_API_URL}`, {
    cache: createDiskCache<string, OSWebBook | undefined>('osweb'),
  });
  const searchClient = createSearchClient(`http://localhost:${port}${REACT_APP_SEARCH_URL}`);
  const highlightClient = createHighlightClient(`http://localhost:${port}${REACT_APP_HIGHLIGHTS_URL}`);
  // prerendering has no environment.json, so it never searches or launches practice questions
  const assessmentsClient = createAssessmentsClient();
  const bookConfigLoader = createBookConfigLoader();

  const {server} = await startServer({port, onlyProxy: true});
  const renderHelpers = {
    archiveLoader,
    assessmentsClient,
    bookConfigLoader,
    config,
    highlightClient,
    osWebLoader,
    searchClient,
    // prerendering has no session credentials
    sessionCredential: {type: 'cookie' as const},
    userLoader,
    imageCDNUtils: createImageCDNUtils({prefetchResolutions: true}),
  };

  const books = await prepareBooks(archiveLoader, osWebLoader);

  for (const book of books) {
    const bookPages = prepareBookPages(book);
    const sitemap = await renderPages(renderHelpers, bookPages);

    await renderSitemap(book.slug, sitemap);
  }

  await renderSitemapIndex(books);
  await renderContentManifest(books);
  await renderManifest();
  await createRedirects(archiveLoader, osWebLoader);

  const {numPages, elapsedMinutes} = getStats();

  console.log({...stats, elapsedMinutes, networkTime});

  console.log(`Prerender complete. Rendered ${numPages} pages, ${numPages / elapsedMinutes}ppm`);

  server.close();
}

render().catch((e) => {
  console.error(e.message, e.stack);
  process.exit(1);
});
