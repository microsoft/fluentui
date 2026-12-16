import { attr, FASTElement, nullableNumberConverter, Updates } from '@microsoft/fast-element';
import { getElementByIdFromRoot } from '../utils/root-active-element.js';
import { AnchorPositioningCSSSupported, AnchorPositioningHTMLSupported } from '../utils/support.js';
import { uniqueId } from '../utils/unique-id.js';
import type { TooltipPositioningOption } from './tooltip.options.js';

/**
 * A Tooltip Custom HTML Element.
 * Based on ARIA APG Tooltip Pattern {@link https://www.w3.org/WAI/ARIA/apg/patterns/tooltip/ }
 *
 * @tag fluent-tooltip
 *
 * @slot - The default slot. Accepts the content of the tooltip.
 *
 * @public
 */
export class Tooltip extends FASTElement {
  /**
   * The attached element internals
   */
  public elementInternals = this.attachInternals();

  /**
   * The item ID
   *
   * @public
   * @remarks
   * HTML Attribute: id
   */
  @attr
  public id: string = uniqueId('tooltip-');

  /**
   * Set the delay for the tooltip
   */
  @attr({ converter: nullableNumberConverter })
  public delay?: number;

  /**
   * The default delay for the tooltip
   * @internal
   */
  private defaultDelay: number = 250;

  /**
   * Set the positioning of the tooltip
   */
  @attr
  public positioning?: TooltipPositioningOption;

  /**
   * Updates the fallback styles when the positioning changes.
   *
   * @internal
   */
  public positioningChanged(): void {
    this.setFallbackStyles();
  }

  /**
   * The id of the anchor element for the tooltip
   */
  @attr
  public anchor: string = '';

  /**
   * Reference to the anchor element
   * @internal
   */
  private get anchorElement(): HTMLElement | null {
    return getElementByIdFromRoot(this, this.anchor);
  }

  /**
   * Reference to the anchor element's interactive control.
   * @internal
   */
  private get controlElement(): HTMLElement | null {
    const anchor = this.anchorElement;
    const elementIdentity = (anchor?.constructor as { elementIdentity?: string } | undefined)?.elementIdentity;

    if (elementIdentity === 'link') {
      return (anchor as HTMLElement & { control?: HTMLAnchorElement }).control ?? anchor;
    }

    return anchor;
  }

  /**
   * Reference to the anchor positioning style element
   * @internal
   */
  protected anchorPositioningStyleElement: HTMLStyleElement | null = null;

  public constructor() {
    super();
    this.elementInternals.role = 'tooltip';
  }

  public connectedCallback(): void {
    super.connectedCallback();

    this.popover ??= 'auto';
    this.elementInternals.ariaHidden = 'true';

    const anchorElement = this.anchorElement;
    const controlElement = this.controlElement;

    // If the anchor element is not found, tooltip will not be shown
    if (!anchorElement || !controlElement) {
      return;
    }

    // @ts-expect-error - Baseline 2024
    const anchorName = anchorElement.style.anchorName || `--${this.anchor}`;

    const control = controlElement as HTMLElement & { ariaDescribedByElements?: Element[] | null };
    const describedBy = control.ariaDescribedByElements ?? [];
    control.ariaDescribedByElements = describedBy.includes(this) ? describedBy : [...describedBy, this];

    controlElement.addEventListener('focus', this.focusAnchorHandler);
    controlElement.addEventListener('blur', this.blurAnchorHandler);
    controlElement.addEventListener('mouseenter', this.mouseenterAnchorHandler);
    controlElement.addEventListener('mouseleave', this.mouseleaveAnchorHandler);

    if (AnchorPositioningCSSSupported) {
      if (!AnchorPositioningHTMLSupported) {
        // @ts-expect-error - Baseline 2024
        anchorElement.style.anchorName = anchorName;
        // @ts-expect-error - Baseline 2024
        this.style.positionAnchor = anchorName;
      }
      return;
    }

    Updates.enqueue(() => this.setFallbackStyles());
  }

  public disconnectedCallback(): void {
    const controlElement = this.controlElement;

    if (controlElement) {
      controlElement?.removeEventListener('focus', this.focusAnchorHandler);
      controlElement?.removeEventListener('blur', this.blurAnchorHandler);
      controlElement?.removeEventListener('mouseenter', this.mouseenterAnchorHandler);
      controlElement?.removeEventListener('mouseleave', this.mouseleaveAnchorHandler);

      const control = controlElement as HTMLElement & { ariaDescribedByElements?: Element[] | null };
      control.ariaDescribedByElements = (control.ariaDescribedByElements ?? []).filter(el => el !== this);
    }

    super.disconnectedCallback();
  }

  /**
   * Shows the tooltip
   * @param delay - Number of milliseconds to delay showing the tooltip
   * @internal
   */
  public showTooltip(delay: number = this.defaultDelay): void {
    if (!this.anchorPositioningReady) {
      this.setFallbackStyles().then(() => {
        this.showTooltip(delay);
      });
      return;
    }

    setTimeout(() => {
      this.elementInternals.ariaHidden = 'false';
      this.showPopover();
    }, delay);
  }

  /**
   * Hide the tooltip
   * @param delay - Number of milliseconds to delay hiding the tooltip
   * @internal
   */
  public hideTooltip(delay: number = this.defaultDelay): void {
    setTimeout(() => {
      // Detect if the tooltip or anchor element is still hovered and enqueue another hide
      if (this.matches(':hover') || this.anchorElement?.matches(':hover') || this.controlElement?.matches(':hover')) {
        this.hideTooltip(delay);
        return;
      }

      this.elementInternals.ariaHidden = 'true';
      this.hidePopover();
    }, delay);
  }

  /**
   * Show the tooltip on mouse enter
   */
  public mouseenterAnchorHandler = () => this.showTooltip(this.delay);
  /**
   * Hide the tooltip on mouse leave
   */
  public mouseleaveAnchorHandler = () => this.hideTooltip(this.delay);
  /**
   * Show the tooltip on focus
   */
  public focusAnchorHandler = () => this.showTooltip(0);
  /**
   * Hide the tooltip on blur
   */
  public blurAnchorHandler = () => this.hideTooltip(0);

  /**
   * Indicates whether the tooltip styles have been applied for browsers that do not support anchor positioning.
   * @internal
   */
  private anchorPositioningReady: boolean = false;

  /**
   * Sets fallback styles for the tooltip for browsers that do not support CSS anchor positioning.
   * @internal
   */
  private async setFallbackStyles(): Promise<void> {
    if (AnchorPositioningCSSSupported) {
      this.anchorPositioningReady = true;
      return;
    }

    if (!this.anchorElement) {
      return;
    }
    // @ts-expect-error - Baseline 2024
    const anchorName = this.anchorElement.style.anchorName || `--${this.anchor}`;

    // Provide style fallback for browsers that do not support anchor positioning
    if (!this.anchorPositioningStyleElement) {
      this.anchorPositioningStyleElement = document.createElement('style');
      document.head.append(this.anchorPositioningStyleElement);
    }

    let [direction, alignment] = this.positioning?.split('-') ?? [];

    if (!alignment) {
      if (direction === 'above' || direction === 'below') {
        alignment = 'centerX';
      }
      if (direction === 'before' || direction === 'after') {
        alignment = 'centerY';
      }
    }

    const directionCSSMap = {
      above: `bottom: anchor(top);`,
      below: `top: anchor(bottom);`,
      before: `right: anchor(left);`,
      after: `left: anchor(right);`,
    } as const;

    const directionCSS = directionCSSMap[direction as keyof typeof directionCSSMap] ?? directionCSSMap.above;

    const alignmentCSSMap = {
      start: `left: anchor(left);`,
      end: `right: anchor(right);`,
      top: `top: anchor(top);`,
      bottom: `bottom: anchor(bottom);`,
      centerX: `left: anchor(center); translate: -50% 0;`,
      centerY: `top: anchor(center); translate: 0 -50%;`,
    } as const;

    const alignmentCSS = alignmentCSSMap[alignment as keyof typeof alignmentCSSMap] ?? alignmentCSSMap.centerX;

    this.anchorPositioningStyleElement.textContent = /* css */ `
      #${this.anchor} {
        anchor-name: ${anchorName};
      }
      #${this.id} {
        inset: unset;
        position-anchor: ${anchorName};
        position: fixed;
        ${directionCSS}
        ${alignmentCSS}
      }
    `;

    if ((window as any).CSS_ANCHOR_POLYFILL) {
      await (window as any).CSS_ANCHOR_POLYFILL({ elements: [this.anchorPositioningStyleElement!] });

      this.anchorPositioningReady = true;
    }
  }
}
