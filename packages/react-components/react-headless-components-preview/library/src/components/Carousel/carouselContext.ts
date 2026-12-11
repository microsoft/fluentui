'use client';

import * as React from 'react';
import type { CarouselNavState } from './CarouselNav/CarouselNav.types';

/** Compound parts whose presence changes how the collection behaves. */
export type CarouselPart = 'previous' | 'next' | 'nav' | 'autoplay';

export type CarouselContextValue = {
  /**
   * Prefix used to generate unique IDs for carousel elements.
   */
  idPrefix: string;
  /**
   * ID of the viewport element.
   */
  viewportId: string;
  /**
   * Ref to the viewport element.
   */
  viewportRef: React.RefObject<HTMLDivElement | null>;
  /**
   * Number of pages. It is 0 in the server render and the first client render, because `CarouselViewport` reports it
   * after mounting.
   */
  pageCount: number;
  /** Zero-based selected page. */
  activeIndex: number;
  /**
   * Zero-based page that was requested, before it is clamped to the rendered pages. While `pending`, it marks the page
   * that will be selected once the carousel knows its pages and controls.
   */
  requestedIndex: number;
  /**
   * True in the server render and the first client render, before the parts have registered. The collection isn't
   * paged yet, so every page is visible; style `[data-pending]` to show only the requested page meanwhile.
   */
  pending: boolean;
  /** Page playing its exit transition, if any. */
  outgoingIndex: number | undefined;
  /** True while a page transition is unsettled. */
  busy: boolean;
  /** Direction of the latest page change: 1 toward Next, -1 toward Previous. */
  direction: 1 | -1;
  /**
   * More than one page, with controls that reach every page: a `CarouselNav`, both Previous and Next, or one of
   * them in a circular collection. Otherwise static.
   */
  paged: boolean;
  /** Paged, with `CarouselPrevious`/`CarouselNext` rendered. */
  buttons: boolean;
  /** Paged, with `CarouselNav` rendered. */
  nav: boolean;
  /** Paged, with an available `CarouselAutoplayButton`. */
  autoplay: boolean;
  playing: boolean;
  /** The user prefers reduced motion: autoplay is unavailable and stopped. */
  reducedMotion: boolean;
  previousUnavailable: boolean;
  nextUnavailable: boolean;
  /** Unavailable and no longer needed as a focus anchor for a running transition. */
  previousHidden: boolean;
  nextHidden: boolean;
  getPageLabel: (position: number, total: number) => string;
  /** Names a slide from its one-based position, and the name the consumer gave it, if any. */
  getSlideLabel: (position: number, total: number, name?: string) => string;
  /** Registers a visible part. Disabled controls are present but do not provide a route or enable playback. */
  register: (part: CarouselPart, available?: boolean) => () => void;
  /** Reports the viewport's page count. */
  setPageCount: (pageCount: number) => void;
  /** Registers the element of the `CarouselPage` at a zero-based index; returns its cleanup. */
  /**
   * Registers a page's element at its index. Returns the cleanup, or `undefined` when another connected page already
   * holds that index, so the page renders without the carousel-managed attributes.
   */
  registerPage: (index: number, element: HTMLElement) => (() => void) | undefined;
  /** The element of the `CarouselPage` at a zero-based index, if rendered. */
  getPage: (index: number) => HTMLElement | undefined;
  select: (index: number, event: React.MouseEvent<HTMLElement> | React.KeyboardEvent<HTMLElement>) => void;
  previous: (event: React.MouseEvent<HTMLElement>) => void;
  next: (event: React.MouseEvent<HTMLElement>) => void;
  toggleAutoplay: (event: React.MouseEvent<HTMLElement>) => void;
  /** Handles arrow, Home and End keys on the tab at zero-based `index`. */
  onNavKeyDown: (event: React.KeyboardEvent<HTMLElement>, index: number) => void;
};

const noop = () => undefined;
const label = (position: number, total: number) => `${position} of ${total}`;
export const defaultSlideLabel = (position: number, total: number, name?: string): string =>
  name ? `${position} of ${total}: ${name}` : `${position} of ${total}`;

const defaultCarouselContextValue: CarouselContextValue = {
  idPrefix: '',
  viewportId: '',
  viewportRef: { current: null },
  pageCount: 0,
  activeIndex: 0,
  requestedIndex: 0,
  pending: false,
  outgoingIndex: undefined,
  busy: false,
  direction: 1,
  paged: false,
  buttons: false,
  nav: false,
  autoplay: false,
  playing: false,
  reducedMotion: false,
  previousUnavailable: true,
  nextUnavailable: true,
  previousHidden: true,
  nextHidden: true,
  getPageLabel: label,
  getSlideLabel: defaultSlideLabel,
  register: () => noop,
  setPageCount: noop,
  registerPage: () => undefined,
  getPage: () => undefined,
  select: noop,
  previous: noop,
  next: noop,
  toggleAutoplay: noop,
  onNavKeyDown: noop,
};

export const CarouselContext = React.createContext<CarouselContextValue | undefined>(undefined);

export const useCarouselContext = (): CarouselContextValue =>
  React.useContext(CarouselContext) ?? defaultCarouselContextValue;

export type CarouselNavContextValue = {
  /** Only a complete set of operable tabs constitutes a pagination route. */
  registerTab: CarouselNavState['registerTab'];
};

export const CarouselNavContext = React.createContext<CarouselNavContextValue | undefined>(undefined);

export const useCarouselNavContext = (): CarouselNavContextValue | undefined => React.useContext(CarouselNavContext);

/** Zero-based index of the item `CarouselNav` is rendering, so a `CarouselNavButton` can omit `index`. */
const CarouselNavItemContext = React.createContext<number | undefined>(undefined);

export const CarouselNavItemProvider = CarouselNavItemContext.Provider;

export const useCarouselNavItemIndex = (): number | undefined => React.useContext(CarouselNavItemContext);

export type CarouselPageContextValue = {
  /** Registers a focusable `CarouselCard` with its page, so the page doesn't need to be a focus stop itself. */
  registerCard: (() => () => void) | undefined;
};

export const CarouselPageContext = React.createContext<CarouselPageContextValue | undefined>(undefined);

export const useCarouselPageContext = (): CarouselPageContextValue | undefined => React.useContext(CarouselPageContext);

/** A slide's one-based position among all of the carousel's slides, known while rendering. */
export type CarouselSlideContextValue = {
  position: number;
  total: number;
  getSlideLabel: (position: number, total: number, name?: string) => string;
};

const CarouselSlideContext = React.createContext<CarouselSlideContextValue | undefined>(undefined);

export const CarouselSlideProvider = CarouselSlideContext.Provider;

export const useCarouselSlideContext = (): CarouselSlideContextValue | undefined =>
  React.useContext(CarouselSlideContext);

/**
 * Render-time viewport state provided by `CarouselViewport`. Unlike the root's `pageCount`, which the viewport
 * reports in a layout effect, this is known during the server render.
 */
export type CarouselViewportContextValue = {
  pageCount: number;
  /** Zero-based position of a page inside `CarouselViewport`. */
  pageIndex: number;
  /**
   * Slides before this page, when every page is a `CarouselPage` element whose slides are direct `CarouselCard`
   * children (fragments flattened), so slide positions are known while rendering.
   */
  slideOffset: number | undefined;
  /** Slides in this page, under the same condition as `slideOffset`. */
  slideCount: number | undefined;
  /** Slides in the whole carousel, under the same condition as `slideOffset`. */
  slideTotal: number | undefined;
};

const CarouselViewportContext = React.createContext<CarouselViewportContextValue | undefined>(undefined);

export const CarouselViewportProvider = CarouselViewportContext.Provider;

export const useCarouselViewportContext = (): CarouselViewportContextValue | undefined =>
  React.useContext(CarouselViewportContext);

/** Register the consumer's part, independently of the carousel's own boundary state. */
export const useCarouselPartRegistration = (
  part: CarouselPart,
  present: boolean,
  available = true,
): ((enabled: boolean) => (() => void) | undefined) => {
  const { register } = useCarouselContext();
  return React.useCallback(
    (enabled: boolean) => (present ? register(part, available && enabled) : undefined),
    [register, part, present, available],
  );
};
