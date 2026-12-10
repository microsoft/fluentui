import { isHTMLElement } from '@fluentui/react-utilities';
import { getBounds, getDocument, getRoot, getStyle, isSet, isWebKit } from './domHelpers';

/** Whether size query containers form containing blocks, measured once by `probeSizeContainer` */
let sizeContainerContains: boolean | undefined;

/**
 * Engines applying layout containment to size query containers (Chromium < 129) offset the fixed child by the
 * container. Reset both elements so page CSS cannot contaminate the cached result. Use geometry: Chromium 118
 * returns a null offsetParent even when the child is contained. Without layout (e.g. jsdom) both overlap.
 */
const probeSizeContainer = (element: Element): boolean => {
  const container = getRoot(element).appendChild(getDocument(element).createElement('div'));
  container.style.cssText = 'all:initial;position:fixed;left:1px;container-type:size';
  // Cloned inline styles skip the CSP check of parsed style attributes
  const contains = getBounds(container.appendChild(container.cloneNode()) as Element).x > getBounds(container).x;
  container.remove();
  return contains;
};

/**
 * Whether a boxed element is the containing block of its fixed descendants, and of its absolute descendants
 * when `absolute` is set. Boxless (`display: contents`) elements never are, `findAncestor` skips them.
 */
export const isContainingBlock = (element: Element, style: CSSStyleDeclaration, absolute?: boolean): boolean =>
  (absolute && !/^(static)?$/.test(style.position)) ||
  // `will-change` forms the containing block before the property itself is applied (unsupported in jsdom)
  ('transform translate scale rotate perspective'.split(' ') as 'scale'[]).some(
    property => isSet(style[property]) || String(style.willChange).includes(property),
  ) ||
  // WebKit ignores filters
  ((isSet(style.filter) || isSet(style.backdropFilter)) && !isWebKit(element)) ||
  /auto|hidden/.test(style.contentVisibility) ||
  (/size/.test(style.containerType) && (sizeContainerContains ??= probeSizeContainer(element))) ||
  /filter/.test(style.willChange) ||
  /paint|layout|strict|content/.test(style.contain);

/** Open popovers and modal dialogs escape the clipping and containing blocks of their ancestors */
export const isTopLayer = (element: Element): boolean => {
  try {
    // A single forgiving `:is()` match per ancestor: unsupported pseudo-classes never match, and environments
    // without `:is()` (e.g. jsdom) throw
    return element.matches(':is(:popover-open, :modal)');
  } catch {
    return false;
  }
};

/** The parent element, through slot assignments and shadow roots but not virtual parents */
export const getPhysicalParent = (element: Element): Element | null => {
  if (isTopLayer(element)) {
    return null;
  }
  let parent: Node | null = element.assignedSlot || element.parentNode;
  if (parent && parent.nodeType === 11) {
    parent = (parent as ShadowRoot).host;
  }
  return parent && parent.nodeType === 1 ? (parent as Element) : null;
};

/**
 * Walks the physical ancestors (including SVG elements) of an element up to (excluding) the root element,
 * stops when the callback returns true and returns that ancestor. Boxless (`display: contents`) ancestors are
 * skipped: without a box they can't scroll, clip, be positioned or form a containing block.
 */
export const findAncestor = (
  element: Element,
  callback: (node: Element, style: CSSStyleDeclaration) => unknown,
): Element | null => {
  const root = getRoot(element);
  for (let node = getPhysicalParent(element); node && node !== root; node = getPhysicalParent(node)) {
    const style = getStyle(node);
    if (style.display !== 'contents' && callback(node, style)) {
      return node;
    }
  }
  return null;
};

/** The ancestors that can clip the element, the closest first */
export const getScrollAncestors = (element: Element): HTMLElement[] => {
  const ancestors: HTMLElement[] = [];
  // The position of an out-of-flow box, which escapes the overflow of the ancestors inside its containing block
  const escaping = (position: string) => (position === 'fixed' || position === 'absolute' ? position : '');
  let strategy = escaping(getStyle(element).position);

  findAncestor(element, (node, style) => {
    // Positioned descendants escape overflow between themselves and their containing block.
    if (strategy && isContainingBlock(node, style, strategy === 'absolute')) {
      strategy = '';
    }
    // The overflow of the body propagates to the viewport, which is always part of the clipping rect
    if (
      !strategy &&
      node !== getDocument(element).body &&
      isHTMLElement(node) &&
      style.display !== 'inline' &&
      /auto|scroll|overlay|hidden|clip/.test(style.overflow + style.overflowX + style.overflowY)
    ) {
      ancestors.push(node);
    }
    strategy ||= escaping(style.position);
  });

  return ancestors;
};
