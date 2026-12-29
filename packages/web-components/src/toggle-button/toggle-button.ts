import { attr } from '@microsoft/fast-element';
import { Button } from '../button/button.js';
import { toggleState } from '../utils/element-internals.js';

/**
 * The base class used for constructing a `<fluent-toggle-button>` custom element.
 *
 * @tag fluent-toggle-button
 *
 * @public
 */
export class ToggleButton extends Button {
  /**
   * Indicates the pressed state of the control.
   *
   * @public
   * @remarks
   * HTML Attribute: `pressed`
   */
  @attr({ mode: 'boolean' })
  public pressed!: boolean;

  /**
   * Updates the pressed state when the `pressed` property changes.
   *
   * @internal
   */
  protected pressedChanged(): void {
    this.setPressedState();
  }

  /**
   * Indicates the mixed state of the control. This property takes precedence over `pressed`.
   *
   * @public
   * @remarks
   * HTML Attribute: `mixed`
   */
  @attr({ mode: 'boolean' })
  public mixed?: boolean;

  /**
   * Updates the pressed state when the `mixed` property changes.
   *
   * @param previous - the previous mixed state
   * @param next - the current mixed state
   * @internal
   */
  protected mixedChanged(): void {
    this.setPressedState();
  }

  /**
   * Toggles the pressed state of the button.
   *
   * @override
   */
  protected press(): void {
    this.pressed = !this.pressed;
  }

  /**
   * Toggle state updates stay synchronous so click listeners observe the new
   * pressed value, including when `type` is submit or reset.
   *
   * @internal
   */
  protected defersFormActivation(): boolean {
    return false;
  }

  connectedCallback(): void {
    super.connectedCallback();
    this.setPressedState();
  }

  /**
   * Sets the `aria-pressed` attribute based on the `pressed` and `mixed` properties.
   *
   * @internal
   */
  private setPressedState(): void {
    if (this.elementInternals) {
      this.elementInternals.ariaPressed = `${this.mixed ? 'mixed' : !!this.pressed}`;
      toggleState(this.elementInternals, 'pressed', !!this.pressed || !!this.mixed);
    }
  }
}
