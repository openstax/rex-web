import type { HTMLElement } from '@openstax/types/lib.dom';
import * as utils from '.';
import { assertDocument } from '../utils';

describe('disableContentTabbingHandler', () => {
  const document = assertDocument();
  let root: HTMLElement;

  beforeEach(() => {
    root = document.createElement('div');
    root.setAttribute('id', 'root');
    document.body.append(root);
  });

  afterEach(() => {
    root.remove();
  });

  it('removes tabbability from content in #root and restores it', () => {
    const tabbableChild = document.createElement('a');
    tabbableChild.setAttribute('href', 'something');
    const notTabbableChild = document.createElement('span');
    const tabbableChildWithTabIndex = document.createElement('span');
    tabbableChildWithTabIndex.setAttribute('tabindex', '2');
    root.append(tabbableChild, notTabbableChild, tabbableChildWithTabIndex);

    const tabbableElementOutsideOfTheRoot = document.createElement('a');
    tabbableElementOutsideOfTheRoot.setAttribute('href', 'asd');
    document.body.append(tabbableElementOutsideOfTheRoot);

    const reverse = utils.disableContentTabbingHandler(true)();

    expect(reverse).toBeInstanceOf(Function);
    expect(root.getAttribute('aria-hidden')).toEqual('true');
    expect(tabbableChild.getAttribute('tabindex')).toEqual('-1');
    expect(notTabbableChild.getAttribute('tabindex')).toEqual(null);
    expect(tabbableChildWithTabIndex.getAttribute('tabindex')).toEqual('-1');
    expect(tabbableChildWithTabIndex.getAttribute('data-prev-tabindex')).toEqual('2');
    expect(tabbableElementOutsideOfTheRoot.getAttribute('tabindex')).toEqual(null);

    reverse?.();

    expect(root.getAttribute('aria-hidden')).toEqual(null);
    expect(tabbableChild.getAttribute('tabindex')).toEqual(null);
    expect(notTabbableChild.getAttribute('tabindex')).toEqual(null);
    expect(tabbableChildWithTabIndex.getAttribute('tabindex')).toEqual('2');
    expect(tabbableChildWithTabIndex.getAttribute('data-prev-tabindex')).toEqual(null);
    expect(tabbableElementOutsideOfTheRoot.getAttribute('tabindex')).toEqual(null);

    tabbableElementOutsideOfTheRoot.remove();
  });

  it('does nothing when disabled', () => {
    const link = document.createElement('a');
    link.setAttribute('href', 'something');
    root.append(link);

    expect(utils.disableContentTabbingHandler(false)()).toBeUndefined();
    expect(link.getAttribute('tabindex')).toEqual(null);
    expect(root.getAttribute('aria-hidden')).toEqual(null);
  });

  it('does nothing when there is no #root', () => {
    root.remove();

    expect(utils.disableContentTabbingHandler(true)()).toBeUndefined();
  });
});
