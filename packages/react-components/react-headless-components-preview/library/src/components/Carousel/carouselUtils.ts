import * as React from 'react';
import { getActiveElement } from '../../hooks/top-layer/utils';

const IS_REACT_19 = parseInt(React.version, 10) >= 19;

/**
 * `inert` as an ordinary prop. React 19 takes a boolean; earlier versions don't know the attribute and render only a
 * string value (`true` warns), while React 19 treats `''` as false. `false` still overrides an `inert` the consumer
 * passed.
 */
export const inertProps = (inert: boolean): { inert?: boolean } => ({
  inert: inert ? ((IS_REACT_19 ? true : '') as unknown as boolean) : undefined,
});

export const isControlDisabled = (props: {
  disabled?: boolean;
  disabledFocusable?: boolean;
  'aria-disabled'?: React.AriaAttributes['aria-disabled'];
}): boolean =>
  !!(props.disabled || props.disabledFocusable || props['aria-disabled'] === true || props['aria-disabled'] === 'true');

/** An explicitly hidden or inert part cannot provide an operable route, irrespective of page boundaries. */
export const isControlHidden = (props: { hidden?: boolean; inert?: boolean }): boolean =>
  !!(props.hidden || props.inert);

/** A child with fragments flattened away, keyed by its full path through those fragments. */
export type FlatChild = { key: string; node: React.ReactNode };

/**
 * Children with fragments flattened, as the viewport's pages or a page's slides. Each key encodes the full path of
 * keys through the fragments, so children in different fragments can't collide with each other or with keyed
 * siblings, and keyed children keep their key when they move.
 */
export const flattenChildren = (children: React.ReactNode, path: readonly string[] = []): FlatChild[] =>
  React.Children.toArray(children).flatMap((child, i): FlatChild[] => {
    const childPath = [...path, React.isValidElement(child) && child.key !== null ? String(child.key) : `#${i}`];
    return React.isValidElement<{ children?: React.ReactNode }>(child) && child.type === React.Fragment
      ? flattenChildren(child.props.children, childPath)
      : [{ key: JSON.stringify(childPath), node: child }];
  });

const carouselPartKey = Symbol.for('fluentui.carouselPart');

/**
 * Marks a component that renders `CarouselPage` or `CarouselCard`, like a styled wrapper built from `useCarouselPage`
 * or `useCarouselCard`, so the carousel numbers its slides as it numbers the built-in ones. Returns the component.
 */
export const markCarouselPart = <T extends React.ElementType>(component: T, part: 'page' | 'card'): T => {
  (component as unknown as Record<symbol, string>)[carouselPartKey] = part;
  return component;
};

/** Whether a node is an element of the built-in part, or of a component marked as that part. */
export const isCarouselPart = (
  node: React.ReactNode,
  builtIn: React.ElementType,
  part: 'page' | 'card',
): node is React.ReactElement<Record<string, unknown>> => {
  if (!React.isValidElement(node)) {
    return false;
  }
  const type = node.type as unknown as Record<symbol, unknown> | string | undefined;
  return (
    node.type === builtIn ||
    (typeof type === 'object' || typeof type === 'function' ? type?.[carouselPartKey] === part : false)
  );
};

/**
 * Whether content shows text that names it, so a default `aria-label` would contradict the visible label. Text inside
 * `aria-hidden` elements doesn't count, and components can't be inspected, so they don't either.
 */
export const hasVisibleText = (node: React.ReactNode): boolean =>
  typeof node !== 'function' &&
  flattenChildren(node).some(({ node: child }) => {
    if (typeof child === 'string') {
      return child.trim() !== '';
    }
    if (typeof child === 'number') {
      return true;
    }
    if (!React.isValidElement<{ children?: React.ReactNode; 'aria-hidden'?: unknown }>(child)) {
      return false;
    }
    const hidden = child.props['aria-hidden'];
    return (
      typeof child.type === 'string' && hidden !== true && hidden !== 'true' && hasVisibleText(child.props.children)
    );
  });

/** A card that is hidden or inert is no slide a user can reach, so it gets no position. */
export const isSlideHidden = (card: React.ReactElement<Record<string, unknown>>): boolean =>
  isControlHidden(card.props as { hidden?: boolean; inert?: boolean });

/** Content that can't render a slide: text, and plain elements whose own content can't either. */
const isSlideFree = (node: React.ReactNode): boolean =>
  !React.isValidElement<{ children?: unknown }>(node)
    ? typeof node !== 'object' || node === null
    : typeof node.type === 'string' &&
      typeof node.props.children !== 'function' &&
      flattenChildren(node.props.children as React.ReactNode).every(child => isSlideFree(child.node));

/**
 * The number of slides in a viewport child, when it is a page element whose children (fragments flattened) are cards,
 * or content that can't contain a card, like a heading. Any other child might render slides of its own, so the count
 * is unknown. Hidden and inert cards don't count.
 */
export const countStaticSlides = (
  node: React.ReactNode,
  pageType: React.ElementType,
  cardType: React.ElementType,
): number | undefined => {
  if (!isCarouselPart(node, pageType, 'page')) {
    return undefined;
  }
  const { children } = node.props;
  if (typeof children === 'function') {
    return undefined;
  }
  let count = 0;
  for (const { node: child } of flattenChildren(children as React.ReactNode)) {
    if (isCarouselPart(child, cardType, 'card')) {
      count += isSlideHidden(child) ? 0 : 1;
    } else if (!isSlideFree(child)) {
      return undefined;
    }
  }
  return count;
};

const tabStops =
  'a[href], area[href], button, input:not([type="hidden"]), select, textarea, iframe, audio[controls], video[controls], ' +
  'details > summary:first-of-type, [contenteditable]:not([contenteditable="false"]), [tabindex]';

const isSequential = (target: HTMLElement): boolean =>
  (!target.hasAttribute('tabindex') || target.tabIndex >= 0) && !target.matches(':disabled');

const tryFocus = (target: HTMLElement): boolean => {
  if (target.closest('[hidden], [inert], [aria-hidden="true"]') || target.matches(':disabled')) {
    return false;
  }
  target.focus({ preventScroll: true });
  return getActiveElement(target) === target;
};

/** Prefer the card's focus stop, then sequentially focusable content, then the page itself. */
export function focusCarouselPage(page: HTMLElement): void {
  if (Array.from(page.querySelectorAll<HTMLElement>('[data-carousel-card]')).some(tryFocus)) {
    return;
  }
  for (const target of Array.from(page.querySelectorAll<HTMLElement>(tabStops))) {
    // For named radios, :indeterminate means that no radio in the group is checked.
    if (
      isSequential(target) &&
      !target.matches('input[type="radio"][name]:not([name=""]):not(:checked):not(:indeterminate)') &&
      tryFocus(target)
    ) {
      return;
    }
  }
  if (!page.hasAttribute('tabindex')) {
    page.setAttribute('tabindex', '-1');
    page.addEventListener(
      'blur',
      () => {
        // The page may have become a persistent focus stop in the meantime.
        if (page.getAttribute('tabindex') === '-1') {
          page.removeAttribute('tabindex');
        }
      },
      { once: true },
    );
  }
  tryFocus(page);
}

/** Focus the selected page, clamped to the pages that are still rendered. */
export function focusSelectedPage(getPage: (index: number) => HTMLElement | undefined, index: number): void {
  for (let i = index; i >= 0; i--) {
    const page = getPage(i);
    if (page) {
      focusCarouselPage(page);
      return;
    }
  }
}
