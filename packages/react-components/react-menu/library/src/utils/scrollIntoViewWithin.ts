/**
 * Scrolls `element` into view with the browser's `element.scrollIntoView({ block: 'nearest', inline: 'nearest' })`,
 * which keeps scroll padding and scroll margins and handles transforms and shadow roots, closed ones too. It then puts
 * back the scroll position of each element outside `container`, so only `container` and the scroll containers in it
 * move. The scroll is instant, also with `scroll-behavior: smooth`. It does nothing if `element` is not in
 * `container` in the composed tree.
 *
 * @internal
 */
export function scrollIntoViewWithin(element: HTMLElement, container: HTMLElement): void {
  let parent = getComposedParent(element);
  while (parent && parent !== container) {
    parent = getComposedParent(parent);
  }
  if (!parent) {
    return;
  }

  // The browser also scrolls the elements outside `container` that `element` is not in view in. Their scroll positions
  // are put back right away, before the next paint, so they do not move on screen.
  const outside: { ancestor: Element; left: number; top: number }[] = [];
  for (let ancestor = getComposedParent(container); ancestor; ancestor = getComposedParent(ancestor)) {
    outside.push({ ancestor, left: ancestor.scrollLeft, top: ancestor.scrollTop });
  }

  element.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });

  for (const { ancestor, left, top } of outside) {
    if (ancestor.scrollLeft !== left || ancestor.scrollTop !== top) {
      ancestor.scrollTo({ left, top, behavior: 'instant' });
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
