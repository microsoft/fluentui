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

/**
 * The number of slides in a viewport child, when it is a `pageType` element whose children (fragments flattened) are
 * all `cardType` elements. Any other child might render slides of its own, so the count is unknown.
 */
export const countStaticSlides = (
  node: React.ReactNode,
  pageType: React.ElementType,
  cardType: React.ElementType,
): number | undefined => {
  if (!React.isValidElement<{ children?: unknown }>(node) || node.type !== pageType) {
    return undefined;
  }
  const { children } = node.props;
  if (typeof children === 'function') {
    return undefined;
  }
  const slides = flattenChildren(children as React.ReactNode);
  return slides.every(slide => isElementOfType(slide.node, cardType)) ? slides.length : undefined;
};

export const isElementOfType = (node: React.ReactNode, type: React.ElementType): node is React.ReactElement =>
  React.isValidElement(node) && node.type === type;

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
