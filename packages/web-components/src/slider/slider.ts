import { attr, FASTElement, Observable, observable, Updates } from '@microsoft/fast-element';
import { maybeSetAutoFocus } from '../utils/autofocus.js';
import { numberLikeStringConverter } from '../utils/converters.js';
import type { Orientation } from '../utils/orientation.js';
import { type SliderConfiguration, SliderMode } from './slider.options.js';

const ariaRelations = [
  ['aria-labelledby', 'ariaLabelledByElements'],
  ['aria-describedby', 'ariaDescribedByElements'],
  ['aria-details', 'ariaDetailsElements'],
  ['aria-errormessage', 'ariaErrorMessageElements'],
] as const;

/**
 * The base class used for constructing a fluent-slider custom element
 *
 * @tag fluent-slider
 *
 * @slot thumb - The slot for a custom thumb element.
 * @csspart thumb-container - The container element of the thumb.
 * @csspart track-container - The container element of the track.
 * @fires { Event } change - Fires a custom 'change' event when the value changes.
 * @presentational {SliderSize | undefined} size - The size of the slider.
 *
 * @public
 */
export class Slider extends FASTElement implements SliderConfiguration {
  /**
   * Identifies Slider and its subclasses independently of their tag names.
   *
   * @internal
   */
  public static readonly elementIdentity = 'slider';

  /**
   * The internal {@link https://developer.mozilla.org/docs/Web/API/ElementInternals | `ElementInternals`} instance for the component.
   *
   * @internal
   */
  public elementInternals: ElementInternals = this.attachInternals();

  /**
   * The form-associated flag.
   * @see {@link https://html.spec.whatwg.org/multipage/custom-elements.html#custom-elements-face-example | Form-associated custom elements}
   *
   * @public
   */
  public static formAssociated = true;

  /**
   * A reference to all associated `<label>` elements.
   *
   * @public
   */
  public get labels(): ReadonlyArray<Node> {
    return Object.freeze(Array.from(this.elementInternals.labels));
  }

  /**
   * @internal
   */
  public handleChange(_: any, propertyName: string): void {
    switch (propertyName) {
      case 'min':
      case 'max':
      case 'step': {
        if (!this.control || !this.track) {
          return;
        }
        this.control.min = this.minAsNumber.toString();
        this.control.max = this.maxAsNumber.toString();
        this.control.step = this.stepAsNumber.toString();
        if (!this.supportsTypedAttr) {
          this.track.style.setProperty('--_slider-min', this.control.min);
        }
        this.updateTrackInput('max', this.control.max);
        this.updateTrackInput('step', this.control.step);
        this.control.value = this.value;
        if (this.value !== this.control.value) {
          this.value = this.control.value;
        } else {
          this.updateControlValue();
          this.setFormValue(this.value);
        }
        break;
      }
    }
  }

  /**
   * The initial value of the input.
   *
   * @public
   * @remarks
   * HTML Attribute: `value`
   */
  @attr({ attribute: 'value', mode: 'fromView' })
  public initialValue!: string;

  /**
   * Sets the value of the input when the value attribute changes.
   *
   * @param prev - The previous value
   * @param next - The current value
   * @internal
   */
  protected initialValueChanged(_: string, next: string): void {
    if (this.$fastController.isConnected) {
      this.value = next;
    } else {
      this._value = next;
    }
  }

  /**
   * The element's validity state.
   *
   * @public
   * @remarks
   * Reflects the {@link https://developer.mozilla.org/docs/Web/API/ElementInternals/validity | `ElementInternals.validity`} property.
   */
  public get validity(): ValidityState {
    return this.elementInternals.validity;
  }

  /**
   * The element's validation message.
   *
   * @public
   * @remarks
   * Reflects the {@link https://developer.mozilla.org/en-US/docs/Web/API/ElementInternals/validationMessage | `ElemenentInternals.validationMessage`} property.
   */
  public get validationMessage(): string {
    return this.elementInternals.validationMessage;
  }

  /**
   * Whether the element is a candidate for its owning form's constraint validation.
   *
   * @public
   * @remarks
   * Reflects the {@link https://developer.mozilla.org/en-US/docs/Web/API/ElementInternals/willValidate | `ElementInternals.willValidate`} property.
   */
  public get willValidate() {
    return this.elementInternals.willValidate;
  }

  /**
   * Checks the element's validity.
   * @public
   * @remarks
   * Reflects the {@link https://developer.mozilla.org/en-US/docs/Web/API/ElementInternals/checkValidity | `ElementInternals.checkValidity`} method.
   */
  public checkValidity() {
    return this.elementInternals.checkValidity();
  }

  /**
   * Reports the element's validity.
   * @public
   * @remarks
   * Reflects the {@link https://developer.mozilla.org/en-US/docs/Web/API/ElementInternals/reportValidity | `ElementInternals.reportValidity`} method.
   */
  public reportValidity() {
    return this.elementInternals.reportValidity();
  }

  /**
   * Sets a custom validity message.
   * @public
   */
  public setCustomValidity(message: string) {
    this.setValidity({ customError: !!message }, message);
  }

  /**
   * Sets the validity of the control.
   *
   * @param flags - Validity flags to set.
   * @param message - Optional message to supply. If not provided, the control's `validationMessage` will be used.
   * @param anchor - Optional anchor to use for the validation message.
   *
   * @internal
   */
  public setValidity(flags?: Partial<ValidityState>, message?: string, anchor?: HTMLElement): void {
    if (this.$fastController.isConnected) {
      if (this.isDisabled) {
        this.elementInternals.setValidity({});
        return;
      }

      this.elementInternals.setValidity(
        { customError: !!message, ...flags },
        message ?? this.validationMessage,
        anchor,
      );
    }
  }

  /**
   * The internal value of the input.
   *
   * @internal
   */
  private _value!: string;

  /**
   * The current value of the input.
   *
   * @public
   */
  public get value(): string {
    Observable.track(this, 'value');
    return this._value?.toString() ?? '';
  }

  public set value(value: string) {
    if (!this.$fastController.isConnected) {
      this._value = value.toString();
      return;
    }

    this.control.value = value;
    this._value = this.control.value;
    this.updateControlValue();
    this.$emit('change');
    this.setFormValue(this._value);
    Observable.notify(this, 'value');
  }

  /**
   * Resets the form value to its initial value when the form is reset.
   *
   * @internal
   */
  formResetCallback(): void {
    this.value = this.initialValue ?? '';
  }

  /**
   * Disabled the component when its associated form is disabled.
   *
   * @internal
   *
   * @privateRemarks
   * DO NOT change the `disabled` property or attribute here, because if the
   * `disabled` attribute is present, reenabling an ancestor `<fieldset>`
   * element will not reenabling this component.
   */
  formDisabledCallback(disabled: boolean): void {
    this.setDisabledSideEffect(disabled);
  }

  /**
   * Reflects the {@link https://developer.mozilla.org/docs/Web/API/ElementInternals/setFormValue | `ElementInternals.setFormValue()`} method.
   *
   * @internal
   */
  public setFormValue(value: File | string | FormData | null, state?: File | string | FormData | null): void {
    this.elementInternals.setFormValue(value, value ?? state);
  }

  /**
   * @internal
   */
  public track!: HTMLDivElement;

  /**
   * @internal
   */
  public thumb!: HTMLDivElement;

  /**
   * @internal
   */
  public control!: HTMLInputElement;

  /**
   * Property is useful when the silder’s parent <fieldset> element is disabled.
   *
   * @internal
   */
  @observable
  public controlDisabled: boolean = false;

  private accessibilityObserver?: MutationObserver;
  private readonly supportsTypedAttr =
    this.ownerDocument.defaultView?.CSS?.supports('opacity', 'attr(data-value type(<number>), 0)') ?? false;

  /**
   * The value property, typed as a number.
   *
   * @public
   */
  public get valueAsNumber(): number {
    return parseFloat(this.value);
  }

  public set valueAsNumber(next: number) {
    this.value = next.toString();
  }

  /**
   * Custom function that generates the accessible value text based on the current value.
   *
   * @public
   */
  @observable
  public valueTextFormatter: (value: string) => string = () => '';
  protected valueTextFormatterChanged(): void {
    this.updateControlValue();
  }

  /**
   * The element's disabled state.
   * @public
   * @remarks
   * HTML Attribute: `disabled`
   */
  @attr({ mode: 'boolean' })
  public disabled: boolean = false;
  protected disabledChanged(): void {
    this.setDisabledSideEffect(this.disabled);
  }

  /**
   * Returns true if the component or its associated fieldset is disabled.
   *
   * @internal
   */
  protected get isDisabled() {
    return this.disabled || this.controlDisabled || (this.isConnected && this.matches(':disabled'));
  }

  /**
   * The minimum allowed value.
   *
   * @public
   * @remarks
   * HTML Attribute: min
   */
  @attr({ converter: numberLikeStringConverter })
  public min: string = '';
  protected minChanged(): void {
    if (this.$fastController.isConnected) {
      this.handleChange(this, 'min');
    }
  }

  /**
   * Returns the min property or the default value
   *
   * @internal
   */
  private get minAsNumber(): number {
    if (this.min !== undefined) {
      const parsed = parseFloat(this.min);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
    return 0;
  }

  /**
   * The maximum allowed value.
   *
   * @public
   * @remarks
   * HTML Attribute: max
   */
  @attr({ converter: numberLikeStringConverter })
  public max: string = '';
  protected maxChanged(): void {
    if (this.$fastController.isConnected) {
      this.handleChange(this, 'max');
    }
  }

  /**
   * Returns the max property or the default value
   *
   * @internal
   */
  private get maxAsNumber(): number {
    if (this.max !== undefined) {
      const parsed = parseFloat(this.max);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
    return 100;
  }

  /**
   * Value to increment or decrement via arrow keys, mouse click or drag.
   *
   * @public
   * @remarks
   * HTML Attribute: step
   */
  @attr({ converter: numberLikeStringConverter })
  public step: string = '';
  protected stepChanged(): void {
    if (this.$fastController.isConnected) {
      this.handleChange(this, 'step');
    }
  }

  /**
   * Returns the step property as a number.
   *
   * @internal
   */
  private get stepAsNumber(): number {
    if (this.step !== undefined) {
      const parsed = parseFloat(this.step);
      if (Number.isFinite(parsed) && parsed > 0) {
        return parsed;
      }
    }
    return 1;
  }

  /**
   * The orientation of the slider.
   *
   * @public
   * @remarks
   * HTML Attribute: orientation
   *
   * @privateRemarks
   * When checking the value of `this.orientation`, always compare it to
   * `Orientation.vertical`, never to `Orientation.horizontal`, it’s because
   * this property is optional, so it could be `undefined`. So any
   * orientation-related behavior should consider horizontal as default, and
   * apply different behavior when it’s vertical.
   */
  @attr
  public orientation?: Orientation;

  /**
   * The selection mode.
   *
   * @public
   * @remarks
   * HTML Attribute: mode
   */
  @attr
  public mode: SliderMode = SliderMode.singleValue;

  public connectedCallback(): void {
    super.connectedCallback();

    Updates.enqueue(() => {
      if (!this.$fastController.isConnected) {
        return;
      }

      this.setDisabledSideEffect(this.disabled || this.matches(':disabled'));
      this.handleChange(this, 'step');
      this.syncControlAccessibility();
      this.accessibilityObserver ??= new MutationObserver(this.syncControlAccessibility);
      this.accessibilityObserver.observe(this, {
        attributes: true,
        attributeFilter: ['aria-label', 'aria-description', ...ariaRelations.map(([attribute]) => attribute)],
      });
    });

    maybeSetAutoFocus(this);
  }

  /**
   * @internal
   */
  public disconnectedCallback(): void {
    super.disconnectedCallback();

    this.accessibilityObserver?.disconnect();
  }

  /**
   * Increment the value by the step
   *
   * @public
   */
  public increment(): void {
    this.control.stepUp(this.matches(':dir(rtl)') ? -1 : 1);
    this.value = this.control.value;
  }

  /**
   * Decrement the value by the step
   *
   * @public
   */
  public decrement(): void {
    this.control.stepDown(this.matches(':dir(rtl)') ? -1 : 1);
    this.value = this.control.value;
  }

  private updateControlValue(): void {
    if (this.control && this.track) {
      this.updateTrackInput('value', this.control.value);
      this.control.ariaValueText =
        typeof this.valueTextFormatter === 'function' ? this.valueTextFormatter(this.value) : '';
    }
  }

  private updateTrackInput(name: 'value' | 'max' | 'step', value: string): void {
    if (this.supportsTypedAttr) {
      this.track.dataset[name] = value;
    } else {
      this.track.style.setProperty(`--_slider-${name}`, value);
    }
  }

  /**
   * Synchronizes native range interaction with the public value and change event.
   *
   * @internal
   */
  public controlInputHandler(event: Event): boolean {
    event.stopPropagation();
    if (!this.isDisabled) {
      this.value = this.control.value;
    }
    return true;
  }

  /**
   * @internal
   */
  public controlChangeHandler(event: Event): boolean {
    event.stopPropagation();
    this.clickHandler();
    return true;
  }

  /**
   * @internal
   */
  public clickHandler(): boolean {
    // Safari does not focus range inputs on pointer interaction or label activation.
    if (!this.isDisabled) {
      this.control.focus();
    }
    return true;
  }

  private syncControlAccessibility = (): void => {
    if (!this.control) {
      return;
    }

    const control = this.control;

    for (const attribute of ['aria-label', 'aria-description']) {
      const value = this.getAttribute(attribute);
      if (value !== null) {
        control.setAttribute(attribute, value);
        this.removeAttribute(attribute);
      }
    }

    for (const [attribute, property] of ariaRelations) {
      if (!this.hasAttribute(attribute)) {
        continue;
      }
      // @ts-expect-error: Baseline 2025
      const references: ReadonlyArray<Element> | null = this[property];
      // @ts-expect-error: Baseline 2025
      control[property] = references?.length ? Array.from(references) : null;
      if (!references?.length) {
        control.removeAttribute(attribute);
      }
      this.removeAttribute(attribute);
    }

    this.accessibilityObserver?.takeRecords();
  };

  /**
   * Makes sure the side effects of set up when the disabled state changes.
   */
  private setDisabledSideEffect(disabled: boolean = this.isDisabled): void {
    Updates.enqueue(() => {
      this.controlDisabled = disabled;
    });
  }
}
