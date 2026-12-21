import { isHTMLElement } from '@fluentui/react-utilities';

/**
 * Gives `element` the focus and lets the browser scroll to the focused element, then puts back the scroll position of
 * each element outside `container`, so only `container` and the scroll containers in it stay scrolled. These scrolls
 * are instant, also in an element with `scroll-behavior: smooth`.
 *
 * The browser's own scroll keeps scroll padding and scroll margins and handles transforms and shadow roots. It also
 * goes to the element that ends up with the focus when that is not `element`: an element in a shadow root whose host
 * delegates focus, a closed one too, or an element that a focus handler moves the focus to. If the focus ends up
 * outside `container`, nothing is put back.
 *
 * @internal
 */
export function focusWithoutScrollingOutside(element: HTMLElement, container: HTMLElement): void {
  // In Chromium and Firefox the focus call also scrolls the elements outside `container` that the focused element is
  // not in view in. Their scroll positions are put back right after it, before the next paint, so they do not move on
  // screen. WebKit scrolls later, and that scroll is not put back.
  const win = container.ownerDocument.defaultView;
  const outside: { ancestor: Element; left: number; top: number }[] = [];
  for (let ancestor = getComposedParent(container); ancestor; ancestor = getComposedParent(ancestor)) {
    outside.push({ ancestor, left: ancestor.scrollLeft, top: ancestor.scrollTop });
  }

  // An element with `scroll-behavior: smooth` only starts to scroll during the focus call, so its scroll position could
  // not be put back after it. Chromium before version 130 also runs the scrolls of a focus call one after another, and
  // putting back a scroll position stops the ones that have not ended, so `container` would not scroll to the
  // focused element. For the length of the call, `element` and each element it is in scroll at once.
  const smooth: HTMLElement[] = [];
  for (let current: Element | null = element; current; current = getComposedParent(current)) {
    if (isHTMLElement(current) && win?.getComputedStyle(current).scrollBehavior === 'smooth') {
      smooth.push(current);
    }
  }
  const restoreScrollBehavior = smooth.map(disableSmoothScroll);
  try {
    element.focus();
  } finally {
    restoreScrollBehavior.forEach(restore => restore());
  }

  // The root node of `container` has no active element when `container` is in a shadow root and the focus is on an
  // element outside that root, such as one that is assigned to a slot in `container`.
  const root = container.getRootNode() as Document | ShadowRoot;
  let focused = root.activeElement ?? container.ownerDocument.activeElement;
  while (focused?.shadowRoot?.activeElement) {
    focused = focused.shadowRoot.activeElement;
  }
  let parent = focused;
  while (parent && parent !== container) {
    parent = getComposedParent(parent);
  }
  if (!parent) {
    return;
  }

  for (const { ancestor, left, top } of outside) {
    if (ancestor.scrollLeft !== left || ancestor.scrollTop !== top) {
      ancestor.scrollTo({ left, top, behavior: 'instant' });
    }
  }
}

/**
 * Sets `scroll-behavior: auto` on `element` as an inline style. Returns a function that puts the inline style back as
 * it was, unless something else has changed its `scroll-behavior` since.
 */
function disableSmoothScroll(element: HTMLElement): () => void {
  const hadStyleAttribute = element.hasAttribute('style');
  const value = element.style.getPropertyValue('scroll-behavior');
  const priority = element.style.getPropertyPriority('scroll-behavior');
  element.style.setProperty('scroll-behavior', 'auto', 'important');

  return () => {
    // A focus handler can change `scroll-behavior` during the focus call, and that change stays.
    const isUnchanged =
      element.style.getPropertyValue('scroll-behavior') === 'auto' &&
      element.style.getPropertyPriority('scroll-behavior') === 'important';
    if (isUnchanged && value) {
      element.style.setProperty('scroll-behavior', value, priority);
    } else if (isUnchanged) {
      element.style.removeProperty('scroll-behavior');
    }
    // The attribute stays if something else wrote an inline style during the focus call. In Chromium and WebKit,
    // removing the attribute without reading it first leaves an empty `style` attribute behind.
    if (!hadStyleAttribute && element.getAttribute('style') === '') {
      element.removeAttribute('style');
    }
  };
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
