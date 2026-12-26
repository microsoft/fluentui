/**
 * Gives `element` the focus and then puts back the scroll position of each element outside `container`. The browser's own
 * scroll in `container` stays, so the focused element is in view there.
 *
 * @internal
 */
export function focusWithoutScrollingOutside(element: HTMLElement, container: HTMLElement): void {
  const outside: { ancestor: Element; left: number; top: number }[] = [];
  for (let ancestor = getComposedParent(container); ancestor; ancestor = getComposedParent(ancestor)) {
    outside.push({ ancestor, left: ancestor.scrollLeft, top: ancestor.scrollTop });
  }

  element.focus();

  // A focus handler can move the focus out of `container`. The browser's scroll to that element stays.
  // :focus-within also matches when the focused element is in a slot of `container`.
  if (!container.matches(':focus-within')) {
    return;
  }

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
