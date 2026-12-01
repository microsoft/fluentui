import { FASTElement, observable, Updates } from '@microsoft/fast-element';
import { uniqueId } from '../utils/unique-id.js';
import { toggleState } from '../utils/element-internals.js';
import { type SlottableInput, ValidationFlags } from './field.options.js';

/**
 * A Field Custom HTML Element.
 *
 * @public
 */
export class BaseField extends FASTElement {
  /**
   * The mutation observer for the slotted input.
   *
   * @internal
   */
  private _slottedInputObserver?: MutationObserver;

  /**
   * Gets the mutation observer for the slotted input, creating it if it doesn't exist.
   *
   * @internal
   */
  protected get slottedInputObserver(): MutationObserver {
    this._slottedInputObserver ??= new MutationObserver(() => {
      this.setStates();
    });

    return this._slottedInputObserver;
  }

  /**
   * The slotted label elements.
   *
   * @internal
   */
  @observable
  public labelSlot: Node[] = [];

  /**
   * Updates attributes on the slotted label elements.
   *
   * @param prev - the previous list of slotted label elements
   * @param next - the current list of slotted label elements
   */
  protected labelSlotChanged(prev: Node[], next: Node[]) {
    if (next && this.input) {
      this.setLabelProperties();
      this.setStates();
    }
  }

  /**
   * The slotted message elements. Filtered to only include elements with a `flag` attribute.
   *
   * @internal
   */
  @observable
  public messageSlot!: Element[];

  /**
   * Adds or removes the `invalid` event listener based on the presence of slotted message elements.
   *
   * @param prev - the previous list of slotted message elements
   * @param next - the current list of slotted message elements
   * @internal
   */
  public messageSlotChanged(prev: Element[], next: Element[]) {
    toggleState(this.elementInternals, 'has-message', !!next.length);
  }

  /**
   * The slotted inputs.
   *
   * @internal
   * @privateRemarks
   * This field is populated with the `children` directive in the template rather than `slotted`.
   */
  @observable
  public slottedInputs!: SlottableInput[];

  /**
   * Sets the `input` property to the first slotted input.
   *
   * @param prev - The previous collection of inputs.
   * @param next - The current collection of inputs.
   * @internal
   */
  public slottedInputsChanged(prev: SlottableInput[] | undefined, next: SlottableInput[] | undefined) {
    const filtered = next?.filter(node => node.nodeType === Node.ELEMENT_NODE) ?? [];

    if (filtered?.length) {
      this.input = filtered?.[0] as SlottableInput;
    }
  }

  /**
   * The internal {@link https://developer.mozilla.org/docs/Web/API/ElementInternals | `ElementInternals`} instance for the component.
   *
   * @internal
   */
  public elementInternals: ElementInternals = this.attachInternals();

  /**
   * Reference to the first slotted input.
   *
   * @public
   */
  @observable
  public input!: SlottableInput;

  /**
   * Updates the field's states and label properties when the assigned input changes.
   *
   * @param prev - the previous input
   * @param next - the current input
   */
  public inputChanged(prev: SlottableInput | undefined, next: SlottableInput | undefined) {
    if (next) {
      this.setStates();
      this.setLabelProperties();
      this.slottedInputObserver.observe(next, {
        attributes: true,
        attributeFilter: ['disabled', 'required', 'readonly'],
        subtree: true,
      });
    }
  }

  /**
   * Calls the `setStates` method when a `change` event is emitted from the slotted input.
   *
   * @param e - the event object
   * @internal
   */
  public changeHandler(e: Event): boolean | void {
    this.setStates();
    this.setValidationStates();

    return true;
  }

  /**
   * Redirects `click` events to the slotted input.
   *
   * @param e - the event object
   * @internal
   */
  public clickHandler(e: MouseEvent): boolean | void {
    if (this === e.target) {
      this.input.click();
    }

    return true;
  }

  constructor() {
    super();
    this.elementInternals.role = 'presentation';
  }

  connectedCallback(): void {
    super.connectedCallback();
    this.addEventListener('invalid', this.invalidHandler, { capture: true });
  }

  disconnectedCallback(): void {
    this.slottedInputObserver.disconnect();
    this.removeEventListener('invalid', this.invalidHandler, { capture: true });
    super.disconnectedCallback();
  }

  /**
   * Applies the `focus-visible` state to the element when the slotted input receives visible focus.
   *
   * @param e - the focus event
   * @internal
   */
  public focusinHandler(e: FocusEvent): boolean | void {
    if (
      this.matches(':focus-within:has(> :focus-visible)') ||
      (this.input?.constructor.elementIdentity === 'slider' && this.input.control?.matches(':focus-visible'))
    ) {
      toggleState(this.elementInternals, 'focus-visible', true);
    }

    return true;
  }

  /**
   * Removes the `focus-visible` state from the field when a slotted input loses focus.
   *
   * @param e - the focus event
   * @internal
   */
  public focusoutHandler(e: FocusEvent): boolean | void {
    toggleState(this.elementInternals, 'focus-visible', false);
    return true;
  }

  /**
   * Toggles validity state flags on the element when the slotted input emits an `invalid` event (if slotted validation messages are present).
   *
   * @param e - the event object
   * @internal
   */
  public invalidHandler(e: Event): boolean | void {
    if (this.messageSlot.length) {
      e.preventDefault();
    }

    this.setValidationStates();
  }

  /**
   * Sets ARIA and form-related attributes on slotted label elements.
   *
   * @internal
   */
  private async setLabelProperties() {
    const slottedInput = this.input;
    const input = await this.getLabelableInput();

    if (!input || this.input !== slottedInput) {
      return;
    }

    input.id ||= uniqueId('input');

    if (this.input.constructor.elementIdentity === 'slider') {
      this.input.id ||= uniqueId('input');
      const labels = this.labelSlot.filter((label): label is HTMLLabelElement => label instanceof HTMLLabelElement);
      for (const label of labels) {
        label.htmlFor ||= this.input.id;
        label.id ||= `${this.input.id}--label`;
      }
      // Element references can cross into the slider's shadow root; IDREFs cannot.
      // @ts-expect-error Baseline 2025 (April): remove when lib.dom includes ariaLabelledByElements.
      input.ariaLabelledByElements = labels;
      return;
    }

    this.labelSlot?.forEach(label => {
      if (label instanceof HTMLLabelElement) {
        label.htmlFor ||= input.id;
        label.id ||= `${input.id}--label`;
        input.setAttribute('aria-labelledby', label.id);
      }
    });
  }

  private async getLabelableInput(): Promise<HTMLElement | null> {
    const input = this.input;
    if (!input) {
      return null;
    }

    if (input.localName.includes('-') && !input.matches(':defined')) {
      // SSR can hydrate Field before the custom input exposes its element identity.
      await this.ownerDocument.defaultView?.customElements.whenDefined(input.localName);
    }

    return new Promise(resolve => {
      const identity = input.constructor.elementIdentity;
      if (identity !== 'dropdown' && identity !== 'slider') {
        return resolve(input);
      }

      if (input.control) {
        return resolve(input.control);
      }

      if (identity === 'slider') {
        Updates.enqueue(() => resolve(input.control ?? null));
        return;
      }

      new MutationObserver((_, observer) => {
        if (input.control) {
          resolve(input.control);
          observer.disconnect();
        }
      }).observe(input, {
        childList: true,
      });
    });
  }

  /**
   * Toggles the field's states based on the slotted input.
   *
   * @internal
   */
  public setStates() {
    if (this.elementInternals && this.input) {
      toggleState(this.elementInternals, 'disabled', !!this.input.disabled);
      toggleState(this.elementInternals, 'readonly', !!this.input.readOnly);
      toggleState(this.elementInternals, 'required', !!this.input.required);
      toggleState(this.elementInternals, 'checked', !!this.input.checked);
    }
  }

  public setValidationStates() {
    if (!this.input?.validity) {
      return;
    }

    for (const [flag, value] of Object.entries(ValidationFlags)) {
      toggleState(this.elementInternals, value, this.input.validity[flag as keyof ValidityState]);
    }
  }
}
