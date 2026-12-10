import { isHTMLElement } from '@fluentui/react-utilities';
import type { PositioningRect, Strategy } from '../../types';
import { findAncestor, isContainingBlock, isTopLayer } from './ancestors';
import { getClientRect, getScale } from './dimensions';
import { getBounds, getDocument, getRoot, getStyle, getVisualOffsets, getWindow, NO_OFFSET, rect } from './domHelpers';
import type { Scale } from './domHelpers';

export type CoordinateSpace = Scale & { scale: Scale; parent?: HTMLElement | null };

/** The offset and scale of a window's viewport within the top-most same-origin window */
const getWindowSpace = (win: Window): CoordinateSpace => {
  const space = { x: 0, y: 0, scale: { x: 1, y: 1 } };
  for (let frame = win.frameElement; isHTMLElement(frame); frame = getWindow(frame).frameElement) {
    const bounds = getBounds(frame);
    const scale = getScale(frame);
    const css = getStyle(frame);
    space.x = bounds.left + (frame.clientLeft + (parseFloat(css.paddingLeft) || 0) + space.x) * scale.x;
    space.y = bounds.top + (frame.clientTop + (parseFloat(css.paddingTop) || 0) + space.y) * scale.y;
    space.scale.x *= scale.x;
    space.scale.y *= scale.y;
  }
  return space;
};

/** Converts a viewport rect of one window to a viewport rect of another (same-origin) window */
export const convertWindowRect = (value: PositioningRect, from: Window, to: Window): PositioningRect => {
  if (from === to) {
    return value;
  }
  const { x, y, scale } = getWindowSpace(from);
  const target = getWindowSpace(to);
  const targetScale = target.scale;
  return rect(
    (x + value.x * scale.x - target.x) / targetScale.x,
    (y + value.y * scale.y - target.y) / targetScale.y,
    (value.width * scale.x) / targetScale.x,
    (value.height * scale.y) / targetScale.y,
  );
};

const isStatic = (element: Element) => getStyle(element).position === 'static';

export const getOffsetParent = (element: HTMLElement): HTMLElement | null => {
  if (isTopLayer(element)) {
    return null;
  }
  const fixed = getStyle(element).position === 'fixed';
  let parent = fixed ? null : element.offsetParent;
  while (isHTMLElement(parent) && /^(TABLE|TD|TH)$/.test(parent.tagName) && isStatic(parent)) {
    parent = parent.offsetParent;
  }
  // Firefox returns a positioned root element, which is normalized to the body like in other browsers
  const { body } = getDocument(element);
  if (parent === getRoot(element)) {
    parent = body;
  }
  return isHTMLElement(parent) && (parent !== body || !isStatic(parent))
    ? parent
    : // The element that forms the containing block, `null` is the viewport or the initial containing block
      (findAncestor(
        element,
        (node, style) => isHTMLElement(node) && isContainingBlock(node, style, !fixed),
      ) as HTMLElement | null);
};

/** The viewport offset and scale of the coordinate space used to position the element */
export const getCoordinateSpace = (element: HTMLElement, strategy: Strategy): CoordinateSpace => {
  const parent = getOffsetParent(element);
  if (parent) {
    const { x, y, scale } = getClientRect(parent);
    return { parent, scale, x: x - parent.scrollLeft * scale.x, y: y - parent.scrollTop * scale.y };
  }
  const bounds = getBounds(getRoot(element));
  return {
    scale: { x: 1, y: 1 },
    x: strategy === 'fixed' ? 0 : bounds.left,
    y: strategy === 'fixed' ? 0 : bounds.top,
  };
};

/**
 * The reference rect in the floating element's coordinate space, `context` is the reference element or the element
 * that a virtual reference is relative to (the floating element's root element by default).
 */
export const getReferenceRect = (
  reference: { getBoundingClientRect(): DOMRect | PositioningRect },
  context: Element,
  floating: HTMLElement,
  space: CoordinateSpace,
  strategy: Strategy,
): PositioningRect => {
  const floatingWindow = getWindow(floating);
  const referenceWindow = getWindow(context);
  const clientRect = reference.getBoundingClientRect();
  // Virtual rects can have inconsistent x/y; preserve the DOM left/top precedence before converting windows.
  const bounds = convertWindowRect(
    'left' in clientRect ? rect(clientRect.left, clientRect.top, clientRect.width, clientRect.height) : clientRect,
    referenceWindow,
    floatingWindow,
  );
  const visual =
    strategy === 'fixed' && referenceWindow === floatingWindow && !space.parent
      ? getVisualOffsets(floating)
      : NO_OFFSET;
  const { x, y, scale } = space;
  return rect(
    (bounds.x + visual.x - x) / scale.x,
    (bounds.y + visual.y - y) / scale.y,
    bounds.width / scale.x,
    bounds.height / scale.y,
  );
};
