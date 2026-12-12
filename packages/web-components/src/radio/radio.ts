import { BaseCheckbox } from '../checkbox/checkbox.base.js';
import type { BaseRadioGroup } from '../radio-group/radio-group.base.js';

/**
 * A Radio Custom HTML Element.
 * Implements the {@link https://w3c.github.io/aria/#radio | ARIA `radio` role}.
 *
 * @tag fluent-radio
 *
 * @slot checked-indicator - The checked indicator slot
 * @fires {Event} change - Emits a custom change event when the checked state changes
 * @fires {Event} input - Emits a custom input event when the checked state changes
 * @fires {CustomEvent} disabled - Emits a custom disabled event when the disabled state changes
 *
 * @public
 */
export class Radio extends BaseCheckbox {
  /**
   * The element identity. This static property should NOT be overridden by subclasses. It’s designed to provide an
   * unambiguous name for the custom element and its subclass custom elements, regardless of their tag names.
   * @readonly
   * @internal
   */
  static readonly elementIdentity = 'radio';

  constructor() {
    super();
    this.elementInternals.role = 'radio';
  }

  /**
   * Toggles the disabled state when the user changes the `disabled` property.
   *
   * @param prev - the previous value of the `disabled` property
   * @param next - the current value of the `disabled` property
   * @internal
   * @override
   */
  protected disabledChanged(prev: boolean | undefined, next: boolean | undefined): void {
    super.disabledChanged(prev, next);
    this.$emit('disabled', next, { bubbles: true });
  }

  /**
   * This method is a no-op for the radio component.
   *
   * @internal
   * @override
   * @remarks
   * To make a group of radio controls required, see `RadioGroup.required`.
   */
  protected requiredChanged(): void {
    return;
  }

  /**
   * This method is a no-op for the radio component.
   *
   * @internal
   * @override
   * @remarks
   * The radio form value is controlled by the `RadioGroup` component.
   */
  public setFormValue(): void {
    return;
  }

  /**
   * Sets the validity of the control.
   *
   * @internal
   * @override
   * @remarks
   * The radio component does not have a `required` attribute, so this method always sets the validity to `true`.
   */
  public setValidity(): void {
    this.elementInternals.setValidity({});
  }

  /**
   * Sets a custom validity message.
   *
   * @param message - The message to set
   * @public
   * @override
   */
  public setCustomValidity(message: string): void {
    this.elementInternals.setValidity({ customError: !!message }, message);

    if (message) {
      return;
    }

    let group = this.parentElement;
    while (group && (group.constructor as { elementIdentity?: string }).elementIdentity !== 'radio-group') {
      group = group.parentElement;
    }

    // Restore the parent radio group's `valueMissing` state on this radio only, mirroring
    // `BaseRadioGroup.setValidity()` without clearing other radios' custom errors.
    const radioGroup = group as BaseRadioGroup | null;
    if (
      radioGroup?.$fastController.isConnected &&
      radioGroup.required &&
      !radioGroup.value &&
      radioGroup.enabledRadios[0] === this
    ) {
      this.elementInternals.setValidity({ valueMissing: true }, radioGroup.validationMessage, this);
    }
  }

  /**
   * Toggles the checked state of the control.
   *
   * @param force - Forces the element to be checked or unchecked
   * @public
   * @override
   * @remarks
   * The radio checked state is controlled by the `RadioGroup` component, so the `force` parameter defaults to `true`.
   */
  public toggleChecked(force: boolean = true): void {
    super.toggleChecked(force);
  }
}
