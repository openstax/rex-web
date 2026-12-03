import { Element, HTMLDivElement, MouseEvent, KeyboardEvent } from '@openstax/types/lib.dom';
import React, { Component } from 'react';
import { APP_ENV } from '../../../../config';
import { typesetMath } from '../../../../helpers/mathjax';
import Loader from '../../../components/Loader';
import { toastMessageKeys } from '../../../notifications/components/ToastNotifications/constants';
import { assertWindow } from '../../../utils';
import { preloadedPageIdIs } from '../../utils';
import getCleanContent from '../../utils/getCleanContent';
import PageToasts from '../Page/PageToasts';
import { PagePropTypes } from './connector';
import { transformContent, linksToOtherPagesOpenInNewTab } from './contentDOMTransformations';
import * as contentLinks from './contentLinkHandler';
import highlightManager, { stubHighlightManager, UpdateOptions as HighlightUpdateOptions } from './highlightManager';
import * as lazyResources from './lazyResourceManager';
import MinPageHeight from './MinPageHeight';
import PageContent from './PageContent';
import PageNotFound from './PageNotFound';
import RedoPadding from './RedoPadding';
import scrollToTopOrHashManager, { stubScrollToTopOrHashManager } from './scrollToTopOrHashManager';
import searchHighlightManager, { stubManager, UpdateOptions as SearchUpdateOptions } from './searchHighlightManager';
import { validateDOMContent } from './validateDOMContent';
import isEqual from 'lodash/fp/isEqual';
import { createMediaModalManager } from './mediaModalManager';

if (typeof(document) !== 'undefined') {
  import(/* webpackChunkName: "NodeList.forEach" */ 'mdn-polyfills/NodeList.prototype.forEach');
}

const parser = new DOMParser();

export default class PageComponent extends Component<PagePropTypes> {
  public container = React.createRef<HTMLDivElement>();
  private transformedContent?: { inputs: unknown[]; html: string };
  private clickTarget: HTMLDivElement | null = null;
  private searchHighlightManager = stubManager;
  private highlightManager = stubHighlightManager;
  private scrollToTopOrHashManager = stubScrollToTopOrHashManager;
  private processing: Array<Promise<void>> = [];
  private componentDidUpdateCounter = 0;
  private usingMouseInput = true;
  private mediaModalManager = createMediaModalManager();

  private handleMouseDown = () => {
    if (!this.usingMouseInput) {
      this.usingMouseInput = true;
      this.highlightManager.setSnapMode?.(true);
    }
  };

  private handleKeyDown = (event: KeyboardEvent) => {
    const navigationKeys = [
      'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
      'Shift', 'Control', 'Meta', 'Alt', 'Tab', 'Home', 'End', 'PageUp', 'PageDown',
    ];
    if (this.usingMouseInput && navigationKeys.includes(event.key)) {
      this.usingMouseInput = false;
      this.highlightManager.setSnapMode?.(false);
    }
  };

  /**
   * The page HTML after all transformations. The result is reused until one of the values the
   * transformation reads changes, so re-renders caused by other state (such as the focused highlight)
   * do not parse the page again.
   */
  public getTransformedContent = () => {
    const {book, page, services, intl, topHeadingLevel, lockNavigation, currentPath, contentLinks: links} = this.props;
    const inputs = [
      book, page, services.archiveLoader, intl, topHeadingLevel, lockNavigation, currentPath,
      links.references, links.currentPath, links.navigationParams, links.systemQueryParams,
    ];
    const previous = this.transformedContent;

    if (previous && inputs.every((input, index) => input === previous.inputs[index])) {
      return previous.html;
    }

    const html = getCleanContent(book, page, services.archiveLoader, (content) => {
      const parsedContent = parser.parseFromString(content, 'text/html');

      contentLinks.reduceReferences(parsedContent, this.props.contentLinks);
      lazyResources.makeResourcesLazy(parsedContent);

      transformContent(parsedContent, parsedContent.body, this.props, services);

      if (this.props.lockNavigation) {
        linksToOtherPagesOpenInNewTab(parsedContent.body, this.props.currentPath);
      }

      /* this will be removed when all the books are in good order */
      /* istanbul ignore else */
      if (APP_ENV !== 'production') {
        validateDOMContent(parsedContent, parsedContent.body);
      }

      return parsedContent.body.innerHTML;
    });

    // An empty result means the page is not loaded yet, and that can change without any input changing.
    this.transformedContent = html ? {inputs, html} : undefined;

    return html;
  };

  // The page container is a new element when the loading view gives way to the page, so the
  // listener follows it.
  private listenForContentClicks() {
    const container = this.container.current;

    if (container !== this.clickTarget) {
      this.clickTarget?.removeEventListener('click', this.handleContentClick);
      container?.addEventListener('click', this.handleContentClick);
      this.clickTarget = container;
    }
  }

  private handleContentClick = (e: MouseEvent) => {
    const anchor = (e.target as Element).closest('a');

    if (anchor) {
      contentLinks.contentLinkHandler(anchor, () => this.props.contentLinks, this.props.services)(e);
    }
  };

  public componentDidMount() {
    window?.addEventListener('mousedown', this.handleMouseDown);
    window?.addEventListener('keydown', this.handleKeyDown);

    this.postProcess();
    if (!this.container.current) {
      return;
    }
    this.listenForContentClicks();
    this.searchHighlightManager = searchHighlightManager(this.container.current, this.props.intl);
    this.highlightManager = highlightManager(
      this.container.current,
      () => this.props.highlights,
      this.props.services,
      this.props.intl
    );
    this.scrollToTopOrHashManager = scrollToTopOrHashManager(this.container.current);

    // Sometimes data is already populated on mount, eg when navigating to a new tab
    if (this.props.searchHighlights.selectedResult) {
      this.searchHighlightManager.update(null, this.props.searchHighlights, {
        forceRedraw: true,
        onSelect: this.onSearchHighlightSelect,
      });
    }
    this.scrollToTopOrHashManager(null, this.props.scrollToTopOrHash);
    this.mediaModalManager.mount(this.container.current);
}

  public async componentDidUpdate(prevProps: PagePropTypes) {
    // Store the id of this update. We need it because we want to update highlight managers only once
    // per rerender. componentDidUpdate is called multiple times when user navigates quickly.
    const runId = this.getRunId();

    this.listenForContentClicks();

    // When the page changes we want to mount it to the media modal manager
    if (this.container.current) {
      this.mediaModalManager.mount(this.container.current);
    }

    // If page has changed, call postProcess to start mathjax typesetting.
    if (prevProps.page !== this.props.page) {
      this.postProcess();
      this.container.current?.focus();
    }

    // Wait for the mathjax promise set by postProcess from previous or current componentDidUpdate call.
    await Promise.all(this.processing);

    this.scrollToTopOrHashManager(prevProps.scrollToTopOrHash, this.props.scrollToTopOrHash);

    const searchHighlightsChanged = !isEqual(
      prevProps.searchHighlights.searchResults,
      this.props.searchHighlights.searchResults
    );

    // If user navigated quickly between pages then most likely there were multiple componentDidUpdate calls started.
    // We want to update highlight manager only for the last componentDidUpdate.
    if (
      !this.shouldUpdateHighlightManagers(prevProps, this.props, runId) &&
      !searchHighlightsChanged
    ) {
      return;
    }

    const highlightsAddedOrRemoved = this.highlightManager.update(prevProps.highlights, {
      onSelect: this.onHighlightSelect,
    });

    this.searchHighlightManager.update(prevProps.searchHighlights, this.props.searchHighlights, {
      forceRedraw: highlightsAddedOrRemoved,
      onSelect: this.onSearchHighlightSelect,
    });
  }

  public onHighlightSelect: HighlightUpdateOptions['onSelect'] = (selectedHighlight) => {
    if (!selectedHighlight) {
      this.props.addToast(toastMessageKeys.highlights.failure.search, {destination: 'page'});
    }
  };

  public onSearchHighlightSelect: SearchUpdateOptions['onSelect'] = (selectedHighlight) => {
    if (!selectedHighlight) {
      this.props.addToast(toastMessageKeys.search.failure.nodeNotFound, {destination: 'page'});
    }
  };

  public componentWillUnmount() {
    this.clickTarget?.removeEventListener('click', this.handleContentClick);
    this.clickTarget = null;
    window?.removeEventListener('mousedown', this.handleMouseDown);
    window?.removeEventListener('keydown', this.handleKeyDown);

    this.searchHighlightManager.unmount();
    this.highlightManager.unmount();
    this.mediaModalManager.unmount();
  }

  public render() {
    const pageIsReady = this.props.page && this.props.textSize !== null;
    const PT = this.props.ToastOverride ? this.props.ToastOverride : PageToasts;

    return <MinPageHeight>
      <this.highlightManager.CardList />
      <PT />
      <this.mediaModalManager.MediaModalPortal />
      <RedoPadding>
        {this.props.pageNotFound
          ? this.renderPageNotFound()
          : pageIsReady
            ? this.renderContent()
            : this.renderLoading()}
      </RedoPadding>
    </MinPageHeight>;
  }

  private renderContent = () => {
    const html = this.getTransformedContent() || this.getPrerenderedContent();

    return <React.Fragment>
      <PageContent
        key='main-content'
        book={this.props.book}
        className='page-content'
        ref={this.container}
        dangerouslySetInnerHTML={{ __html: html}}
        textSize={this.props.textSize}
      />
      {this.props.children}
    </React.Fragment>;
  };

  private renderLoading = () => <PageContent
    key='main-content'
    ref={this.container}
  >
    <Loader large delay={1500} />
  </PageContent>;

  private renderPageNotFound = () => <PageContent
    key='main-content'
    ref={this.container}
  >
    <PageNotFound />
  </PageContent>;

  private getPrerenderedContent() {
    if (
      typeof(window) !== 'undefined'
      && this.props.page
      && preloadedPageIdIs(window, this.props.page.id)
    ) {
      return this.props.services.prerenderedContent || '';
    }
    return '';
  }

  private postProcess() {
    const container = this.container.current;

    if (!container) {
      return;
    }

    const promise = typesetMath(container, assertWindow());
    this.props.services.promiseCollector.add(promise);
    this.processing.push(promise);

    return promise.then(() => {
      this.processing = this.processing.filter((p) => p !== promise);
    });
  }

  private getRunId(): number {
    const newId = this.componentDidUpdateCounter + 1;
    this.componentDidUpdateCounter = newId;
    return newId;
  }

  /**
   * When a user navigates quickly between pages there are multiple calls to componentDidUpdate
   * and since it is an async function there might be still unresolved promisses that would result
   * in calling highlighter.update multiple times after they are done.
   * see: https://github.com/openstax/unified/issues/1169
   */
  private shouldUpdateHighlightManagers(prevProps: PagePropTypes, props: PagePropTypes, runId: number): boolean {
    // Update search highlight manager if selected result has changed.
    // If we don't do this then for the last componenDidUpdate call prevProps will equal props and it will noop.
    if (!prevProps.searchHighlights.selectedResult && props.searchHighlights.selectedResult) { return true; }
    // Update highlighters only for the latest run
    return this.componentDidUpdateCounter === runId;
  }
}
