import { getActiveElement } from '../../hooks/top-layer/utils';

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

/** Prefer the card's focus stop, then sequentially focusable content, then the group itself. */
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
  if (page.hasAttribute('tabindex')) {
    tryFocus(page);
    return;
  }
  page.setAttribute('tabindex', '-1');
  const onBlur = () => {
    // The group may have become a persistent focus stop in the meantime.
    if (page.getAttribute('tabindex') === '-1') {
      page.removeAttribute('tabindex');
    }
  };
  page.addEventListener('blur', onBlur, { once: true });
  if (!tryFocus(page)) {
    // No blur may follow (e.g. an inert ancestor), so undo the temporary focus stop now. A focus handler may have
    // replaced it with a persistent one before redirecting focus; `onBlur` keeps that.
    page.removeEventListener('blur', onBlur);
    onBlur();
  }
}

/** Focus the selected group, clamped to the groups that are still rendered. */
export function focusSelectedPage(viewport: HTMLElement | null, index: number): void {
  const page = viewport?.children[Math.min(index, viewport.children.length - 1)];
  if (page) {
    focusCarouselPage(page as HTMLElement);
  }
}
