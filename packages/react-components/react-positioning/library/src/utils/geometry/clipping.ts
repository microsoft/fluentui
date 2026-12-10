import { isHTMLElement } from '@fluentui/react-utilities';
import type { ClippingBoundary, PositioningRect, Strategy } from '../../types';
import { getScrollAncestors } from './ancestors';
import { convertWindowRect } from './coordinateSpace';
import { getClientRect } from './dimensions';
import { getRoot, getVisualOffsets, getWindow, NO_OFFSET, rect } from './domHelpers';

export const intersect = (a: PositioningRect, b: PositioningRect): PositioningRect => {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);

  return rect(x, y, Math.min(a.x + a.width, b.x + b.width) - x, Math.min(a.y + a.height, b.y + b.height) - y);
};

/** The visible area of the element within the boundary, in viewport pixels of `floatingWindow` @internal */
export const getClippingRect = (
  element: Element,
  boundary: ClippingBoundary,
  floatingWindow = getWindow(element),
  strategy?: Strategy,
): PositioningRect => {
  const win = getWindow(element);
  const root = getRoot(element);
  const viewport = win.visualViewport;
  // WebKit lays out absolute elements relative to the layout viewport, rect boundaries are in its coordinates too
  const visual = getVisualOffsets(element);
  const layout = strategy === 'fixed' ? NO_OFFSET : visual;
  const clippingAncestors = boundary === 'clippingAncestors';
  let clip = viewport
    ? rect(viewport.offsetLeft - layout.x, viewport.offsetTop - layout.y, viewport.width, viewport.height)
    : rect(0, 0, root.clientWidth, root.clientHeight);
  for (const item of clippingAncestors ? getScrollAncestors(element) : ([] as unknown[]).concat(boundary)) {
    if (item && typeof item === 'object') {
      const { x, y, width, height } = item as PositioningRect;
      clip = intersect(
        clip,
        'nodeType' in item
          ? convertWindowRect(getClientRect(item as HTMLElement), getWindow(item as Node), win)
          : rect(x - visual.x, y - visual.y, width, height),
      );
    }
  }
  const result = convertWindowRect(clip, win, floatingWindow);
  const frame = win.frameElement;
  return clippingAncestors && win !== floatingWindow && isHTMLElement(frame)
    ? intersect(result, getClippingRect(frame, boundary, floatingWindow, strategy))
    : result;
};
