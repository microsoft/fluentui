/**
 * CSS selector used to locate focusable tag elements inside a TagPickerGroup.
 *
 * The focusgroup polyfill manages roving `tabindex` on the tags, so items carry
 * `tabindex="-1"` and remain programmatically focusable without filtering by value.
 * Disabled tags are excluded: natively disabled buttons, and tags rendered as other elements, which mark their
 * disabled state with `data-disabled` (headless Tag) or `aria-disabled="true"` instead.
 */
const NOT_DISABLED = ':not(:disabled):not([data-disabled]):not([aria-disabled="true"])';
const FOCUSABLE_TAG_SELECTOR = `button${NOT_DISABLED}, [tabindex]${NOT_DISABLED}`;

/**
 * Returns `true` when `element`, or one of its ancestors up to `container`, is not rendered or not interactive.
 * Uses attributes and computed styles rather than layout, which jsdom does not compute.
 */
function isHidden(container: HTMLElement, element: HTMLElement): boolean {
  if (element.closest('[hidden], [inert], [aria-hidden="true"]')) {
    return true;
  }
  const view = element.ownerDocument.defaultView;
  for (let node: HTMLElement | null = element; node && node !== container; node = node.parentElement) {
    const style = view?.getComputedStyle(node) ?? node.style;
    if (style.display === 'none' || (node === element && style.visibility === 'hidden')) {
      return true;
    }
  }
  return false;
}

/**
 * Returns the focusable tag elements within `container`, in document order, or an
 * empty array when the container has no matching children.
 */
function getFocusableTags(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_TAG_SELECTOR)).filter(
    element => !isHidden(container, element),
  );
}

/**
 * Moves focus to the last focusable element within the tag group container.
 * Does nothing when the container is empty or contains no focusable tags.
 */
export function focusLastTag(container: HTMLElement): void {
  const focusable = getFocusableTags(container);
  focusable[focusable.length - 1]?.focus();
}

/**
 * Returns `true` when `target` is the last focusable element within the tag
 * group container; `false` otherwise (including when the container is empty).
 */
export function isLastFocusableTag(container: HTMLElement, target: HTMLElement): boolean {
  const focusable = getFocusableTags(container);
  return focusable.length > 0 && focusable[focusable.length - 1] === target;
}
