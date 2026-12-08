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
  /** Zero-based selected group. */
  activeIndex: number;
  /** Group playing its exit transition, if any. */
  outgoingIndex: number | undefined;
  /** True while a group transition is unsettled. */
  busy: boolean;
  /** Direction of the latest group change: 1 toward Next, -1 toward Previous. */
  direction: 1 | -1;
  /**
   * More than one group, with controls that reach every group: a `CarouselNav`, both Previous and Next, or one of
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
  previousUnavailable: boolean;
  nextUnavailable: boolean;
  /** Unavailable and no longer needed as a focus anchor for a running transition. */
  previousHidden: boolean;
  nextHidden: boolean;
  getPageLabel: (position: number, total: number) => string;
  /** Registers a visible part. Disabled controls are present but do not provide a route or enable playback. */
  register: (part: CarouselPart, available?: boolean) => () => void;
  /** Reports the viewport's page count. */
  setPageCount: (pageCount: number) => void;
  /** The element of the page at a zero-based index, if rendered. */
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

const defaultCarouselContextValue: CarouselContextValue = {
  idPrefix: '',
  viewportId: '',
  viewportRef: { current: null },
  pageCount: 0,
  activeIndex: 0,
  outgoingIndex: undefined,
  busy: false,
  direction: 1,
  paged: false,
  buttons: false,
  nav: false,
  autoplay: false,
  playing: false,
  previousUnavailable: true,
  nextUnavailable: true,
  previousHidden: true,
  nextHidden: true,
  getPageLabel: label,
  register: () => noop,
  setPageCount: noop,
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

export type CarouselPageContextValue = {
  /** Registers a focusable `CarouselCard` with its page, so the page doesn't need to be a focus stop itself. */
  registerCard: (() => () => void) | undefined;
};

export const CarouselPageContext = React.createContext<CarouselPageContextValue | undefined>(undefined);

export const useCarouselPageContext = (): CarouselPageContextValue | undefined => React.useContext(CarouselPageContext);

/**
 * Render-time viewport state provided by `CarouselViewport`. Unlike the root's `pageCount`, which the viewport
 * reports in a layout effect, this is known during the server render.
 */
export type CarouselViewportContextValue = {
  pageCount: number;
  /** Zero-based position of a page inside `CarouselViewport`. */
  pageIndex?: number;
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
