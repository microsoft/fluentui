import { isHTMLElement } from '@fluentui/react-utilities';

/**
 * Scrolls each scroll container from the parent of `element` up to `container`, `container` included, so that
 * `element` is in view in it, the way `element.scrollIntoView({ block: 'nearest', inline: 'nearest' })` does. Unlike
 * that call, it scrolls nothing outside `container`. It follows the composed tree, so `element` can be in a shadow
 * root or assigned to a slot.
 *
 * @internal
 */
export function scrollIntoViewWithin(element: HTMLElement, container: HTMLElement): void {
  const parents: Element[] = [];
  for (let parent = getComposedParent(element); parent; parent = getComposedParent(parent)) {
    parents.push(parent);
    if (parent === container) {
      break;
    }
  }
  if (parents[parents.length - 1] !== container) {
    return;
  }

  for (const parent of parents) {
    if (
      isHTMLElement(parent) &&
      (parent.scrollHeight > parent.clientHeight || parent.scrollWidth > parent.clientWidth)
    ) {
      const rect = element.getBoundingClientRect();
      const parentRect = parent.getBoundingClientRect();
      // Client rects include transforms, such as a scale on an ancestor, and scroll offsets do not. offsetWidth and
      // offsetHeight are rounded, so a difference of a pixel or less is not a scale.
      const scaleX =
        parent.offsetWidth && Math.abs(parentRect.width - parent.offsetWidth) > 1
          ? parentRect.width / parent.offsetWidth
          : 1;
      const scaleY =
        parent.offsetHeight && Math.abs(parentRect.height - parent.offsetHeight) > 1
          ? parentRect.height / parent.offsetHeight
          : 1;
      const deltaY = getScrollDelta(
        (rect.top - parentRect.top) / scaleY - parent.clientTop,
        (rect.bottom - parentRect.top) / scaleY - parent.clientTop,
        parent.clientHeight,
      );
      const deltaX = getScrollDelta(
        (rect.left - parentRect.left) / scaleX - parent.clientLeft,
        (rect.right - parentRect.left) / scaleX - parent.clientLeft,
        parent.clientWidth,
      );

      if (deltaX || deltaY) {
        // An instant scroll, also with `scroll-behavior: smooth`, so that this container has moved before the next one
        // is measured.
        parent.scrollBy({ left: deltaX, top: deltaY, behavior: 'instant' });
      }
    }
  }
}

/**
 * Returns the parent of `element` in the composed tree: the slot it is assigned to, the host of the shadow root it is
 * in, or its parent element.
 */
function getComposedParent(element: Element): Element | null {
  const parent = element.assignedSlot ?? element.parentNode;
  // Node.DOCUMENT_FRAGMENT_NODE = 11
  if (parent && parent.nodeType === 11) {
    return (parent as ShadowRoot).host;
  }
  // Node.ELEMENT_NODE = 1
  return parent && parent.nodeType === 1 ? (parent as Element) : null;
}

/**
 * Returns the change of scroll offset that brings the range from `start` to `end` into view in the range from 0 to
 * `size`, with the 'nearest' alignment of `scrollIntoView`.
 */
function getScrollDelta(start: number, end: number, size: number): number {
  if (start < 0 && end > size) {
    return 0;
  }
  if (start < 0) {
    return Math.max(start, end - size);
  }
  if (end > size) {
    return Math.min(start, end - size);
  }

  return 0;
}
