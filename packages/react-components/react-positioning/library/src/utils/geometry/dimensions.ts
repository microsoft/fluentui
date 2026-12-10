import { isHTMLElement } from '@fluentui/react-utilities';
import type { PositioningRect } from '../../types';
import { getBounds, getStyle, rect } from './domHelpers';
import type { Scale } from './domHelpers';

/** CSS dimensions, or the rounded layout dimensions when they differ after rounding */
export const getDimensions = (element: Element): { width: number; height: number; rounded: boolean } => {
  const css = getStyle(element);
  const width = parseFloat(css.width) || 0;
  const height = parseFloat(css.height) || 0;
  const rounded =
    isHTMLElement(element) &&
    (Math.round(width) !== element.offsetWidth || Math.round(height) !== element.offsetHeight);
  return {
    width: rounded ? (element as HTMLElement).offsetWidth : width,
    height: rounded ? (element as HTMLElement).offsetHeight : height,
    rounded,
  };
};

export const getScale = (element: HTMLElement): Scale => {
  const bounds = getBounds(element);
  const { width, height, rounded } = getDimensions(element);
  // Zero, infinite and NaN scales (e.g. of hidden elements) fall back to 1
  const finite = (value: number) => (value && Number.isFinite(value) ? value : 1);
  return {
    x: finite((rounded ? Math.round(bounds.width) : bounds.width) / width),
    y: finite((rounded ? Math.round(bounds.height) : bounds.height) / height),
  };
};

/** The viewport rect of the element's padding box, in CSS pixels of its own window */
export const getClientRect = (element: HTMLElement): PositioningRect & { scale: Scale } => {
  const bounds = getBounds(element);
  const scale = getScale(element);
  return {
    ...rect(
      bounds.left + element.clientLeft * scale.x,
      bounds.top + element.clientTop * scale.y,
      element.clientWidth * scale.x,
      element.clientHeight * scale.y,
    ),
    scale,
  };
};
