import { type ElementViewTemplate, html, ref, ViewTemplate } from '@microsoft/fast-element';
import type { Link } from './link.js';

/**
 * The template for the Link component.
 * @public
 */
export function anchorTemplate<T extends Link>(): ViewTemplate<T> {
  return html<T>`<template
    @focusin="${(x, c) => x.focusHandler(c.event)}"
    @focusout="${(x, c) => x.focusHandler(c.event)}"
    @pointerdown="${(x, c) => x.focusHandler(c.event)}"
    ><a
      part="control"
      tabindex="0"
      aria-atomic="${x => x.controlAriaAtomic}"
      aria-braillelabel="${x => x.controlAriaBraillelabel}"
      aria-brailleroledescription="${x => x.controlAriaBrailleroledescription}"
      aria-busy="${x => x.controlAriaBusy}"
      aria-current="${x => x.controlAriaCurrent}"
      aria-description="${x => x.controlAriaDescription}"
      aria-keyshortcuts="${x => x.controlAriaKeyshortcuts}"
      aria-label="${x => x.controlAriaLabel}"
      aria-live="${x => x.controlAriaLive}"
      aria-relevant="${x => x.controlAriaRelevant}"
      aria-roledescription="${x => x.controlAriaRoledescription}"
      download="${x => x.download}"
      href="${x => x.href}"
      hreflang="${x => x.hreflang}"
      ping="${x => x.ping}"
      referrerpolicy="${x => x.referrerpolicy}"
      rel="${x => x.rel}"
      target="${x => x.target}"
      type="${x => x.type}"
      ${ref('control')}
      ><slot></slot></a
  ></template>`;
}

/**
 * The template for the Link component.
 * @public
 */
export const template: ElementViewTemplate<Link> = anchorTemplate();
