import { Event, HTMLDetailsElement, HTMLElement } from '@openstax/types/lib.dom';
import Cookies from 'js-cookie';
import { findFirstAncestorOrSelf } from '../../app/domUtils';
import { isHtmlElement, isNode } from '../../app/guards';
import { UnionToIntersection } from '../../app/types';
import { disableAnalyticsCookie } from './constants';

export const trackingIsDisabled = () => !!Cookies.get(disableAnalyticsCookie);

type InteractableConfig<T> = {
  events: string[];
  getStateChange: (element: T) => string | undefined;
  getTarget?: (element: T) => HTMLElement | undefined,
  match: (element: unknown) => element is T;
};

// stupid thing to make TS infer the genric type of each config record
const makeInteractableConfig = <T>(config: InteractableConfig<T>) => config;

export const interactableElementEvents = [
  makeInteractableConfig({
    // using click instead of toggle because `toggle` doesn't bubble
    // keyboard navigation and touch also trigger the click event
    events: ['click'],
    getStateChange: (summary: HTMLElement) =>
      (summary.parentElement as HTMLDetailsElement | undefined)?.open ? 'close' : 'open',
    getTarget: (summary: HTMLElement) =>
      summary.parentElement?.tagName === 'DETAILS' ? summary.parentElement : undefined,
    match: (element: unknown): element is HTMLElement =>
      isHtmlElement(element) && element.tagName === 'SUMMARY',
  }),
];

type CombineGuardResults<I> = UnionToIntersection<I extends ((x: unknown) => x is infer T) ? T : never>;

export const addInteractiveListeners = (
  window: Window,
  handler: (target: HTMLElement, stateChange?: string) => void
) => {
  for (const config of interactableElementEvents) {
    for (const event of config.events) {
      window.addEventListener(event, (e: Event) => {
        const match = (el: unknown): el is CombineGuardResults<typeof config.match> => config.match(el);

        const target = e.target && match(e.target) ? e.target : (
          isNode(e.target) && findFirstAncestorOrSelf(e.target, match)
        );
        const reportedTarget = config.getTarget && target ? config.getTarget(target) : target;
        const stateChange = target ? config.getStateChange(target) : undefined;

        if (reportedTarget) {
          handler(reportedTarget, stateChange);
        }
      });
    }
  }
};
