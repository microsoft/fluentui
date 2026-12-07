import { BaseCheckbox } from '../checkbox/checkbox.base.js';
import type { BaseRadioGroup } from '../radio-group/radio-group.base.js';

const groupCheckedUpdates = new WeakSet<Radio>();
const groupDisabledUpdates = new WeakSet<Radio>();

/**
 * Updates a radio's checked state as part of a group-owned transaction.
 *
 * @internal
 */
export function setCheckedFromGroup(radio: Radio, checked: boolean): void {
  groupCheckedUpdates.add(radio);
  try {
    radio.checked = checked;
  } finally {
    groupCheckedUpdates.delete(radio);
  }
}

/**
 * Updates a radio's disabled state as part of a group-owned transaction.
 *
 * @internal
 */
export function setDisabledFromGroup(radio: Radio, disabled: boolean): void {
  groupDisabledUpdates.add(radio);
  try {
    radio.disabled = disabled;
  } finally {
    groupDisabledUpdates.delete(radio);
  }
}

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

  private getRadioGroup(): BaseRadioGroup | undefined {
    for (let parent = this.parentElement; parent; parent = parent.parentElement) {
      const constructor = parent.constructor as { elementIdentity?: string };
      if (constructor.elementIdentity === 'radio-group') {
        return parent as BaseRadioGroup;
      }
    }

    return undefined;
  }

  /**
   * Sets the validity of the control.
   *
   * @internal
   * @override
   * @remarks
   * The radio component does not own `valueMissing`; its value is controlled by the `RadioGroup` component.
   */
  public setValidity(flags?: Partial<ValidityState>, message?: string, anchor?: HTMLElement): void {
    if (groupCheckedUpdates.has(this) || groupDisabledUpdates.has(this)) {
      return;
    }

    const radioGroup = this.getRadioGroup();
    if (
      flags === undefined &&
      message === undefined &&
      anchor === undefined &&
      radioGroup?.isConnected &&
      radioGroup.radios?.includes(this)
    ) {
      if (radioGroup.disabled) {
        return;
      }

      const enabledIndex = radioGroup.enabledRadios.indexOf(this);
      const checkedIndex =
        enabledIndex >= 0 && this.checked ? enabledIndex : radioGroup.enabledRadios.findIndex(radio => radio.checked);
      radioGroup.checkRadio(checkedIndex);
      return;
    }

    const valueMissing = this.elementInternals.validity.valueMissing;
    super.setValidity({ valueMissing, ...flags }, message, anchor ?? (valueMissing ? this : undefined));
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
