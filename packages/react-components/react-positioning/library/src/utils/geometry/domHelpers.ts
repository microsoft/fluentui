import type { PositioningRect } from '../../types';

export type Scale = { x: number; y: number };

// Expression-bodied helpers keep the minified output compact.

export const getDocument = (node: Node): Document => node.ownerDocument!;
export const getWindow = (node: Node): Window => getDocument(node).defaultView!;
export const getRoot = (node: Node): HTMLElement => getDocument(node).documentElement;
export const getStyle = (element: Element): CSSStyleDeclaration => getWindow(element).getComputedStyle(element);

/** A CSS pixel value, an empty string removes the inline style */
export const px = (value: number | undefined): string => (value === undefined ? '' : `${value}px`);

/** Writes an inline style, an empty value removes it */
export const setInlineStyle = (element: HTMLElement, property: string, value: string): void =>
  element.style.setProperty(property, value);

// Properties that are not supported are empty strings (i.e. in jsdom)
export const isSet = (value: string | undefined): boolean => !!value && value !== 'none';

/** Uses `CSS.supports()` of the element's window, which is unavailable in some environments (e.g. jsdom) */
export const isWebKit = (element: Element): boolean =>
  !!(getWindow(element) as Window & typeof globalThis).CSS?.supports?.('-webkit-backdrop-filter', 'none');

/** Shared and never mutated */
export const NO_OFFSET: Scale = { x: 0, y: 0 };

export const getVisualOffsets = (element: Element): Scale => {
  const viewport = getWindow(element).visualViewport;
  return isWebKit(element) && viewport ? { x: viewport.offsetLeft, y: viewport.offsetTop } : NO_OFFSET;
};

export const getBounds = (target: { getBoundingClientRect(): DOMRect | PositioningRect }): DOMRect =>
  target.getBoundingClientRect() as DOMRect;

export const rect = (x: number, y: number, width: number, height: number): PositioningRect => ({ x, y, width, height });
