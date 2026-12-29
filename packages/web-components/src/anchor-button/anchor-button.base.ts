import { attr, FASTElement, observable } from '@microsoft/fast-element';
import { getElementsByIdRefs } from '../patterns/aria-globals.js';
import { setAttributeWithPolicy } from '../utils/dom-policy.js';
import { toggleState } from '../utils/element-internals.js';
import { AnchorARIAElementMappings, AnchorAttributes, type AnchorTarget } from './anchor-button.options.js';

/**
 * An Anchor Custom HTML Element.
 * Based largely on the {@link https://developer.mozilla.org/en-US/docs/Web/HTML/Element/a | <a> element }.
 *
 * @slot start - Content which can be provided before the anchor content
 * @slot end - Content which can be provided after the anchor content
 * @slot - The default slot for anchor content
 * @csspart control - The anchor element
 * @csspart content - The element wrapping anchor content
 *
 * @public
 */
export class BaseAnchor extends FASTElement {
  /**
   * Queue of attribute changes to be reflected to the control element once it becomes available.
   *
   * @internal
   */
  private attributeQueue?: Set<string>;

  /**
   * The element identity. This static property should NOT be overridden by subclasses. It is designed to provide an
   * unambiguous name for the custom element and its subclass custom elements, regardless of their tag names.
   * @readonly
   * @internal
   */
  static readonly elementIdentity = 'link';

  /**
   * The internal {@link https://developer.mozilla.org/docs/Web/API/ElementInternals | `ElementInternals`} instance for the component.
   *
   * @internal
   */
  public elementInternals: ElementInternals = this.attachInternals();

  /**
   * A reference to the internal anchor element.
   *
   * @internal
   */
  @observable
  public control?: HTMLAnchorElement &
    Omit<
      {
        ariaControlsElements?: readonly Element[] | null;
        ariaDescribedByElements?: readonly Element[] | null;
        ariaDetailsElements?: readonly Element[] | null;
        ariaFlowToElements?: readonly Element[] | null;
        ariaLabelledByElements?: readonly Element[] | null;
        ariaOwnsElements?: readonly Element[] | null;
      },
      keyof HTMLAnchorElement
    >;

  /**
   * indicates whether assistive technologies such as a screen reader will present all, or only parts of, the changed
   * region based on the change notifications defined by the `aria-relevant` attribute.
   *
   * @see The {@link https://developer.mozilla.org/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-atomic | `aria-atomic`} attribute
   *
   * @public
   *
   * @remarks
   * HTML attribute: `control-aria-atomic`
   *
   * @privateRemarks
   * This attribute reflects the `aria-atomic` state of the internal anchor element.
   */
  @attr({ attribute: 'control-aria-atomic', mode: 'fromView' })
  controlAriaAtomic?: 'true' | 'false' | string | null;

  /**
   * Defines a string value that labels the current element, which is intended to be converted into Braille.
   *
   * @see The {@link https://developer.mozilla.org/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-braillelabel | `aria-braillelabel`} attribute
   *
   * @public
   * @remarks
   * HTML attribute: `control-aria-braillelabel`
   *
   * @privateRemarks
   * This attribute reflects the `aria-braillelabel` state of the internal anchor element.
   */
  @attr({ attribute: 'control-aria-braillelabel', mode: 'fromView' })
  controlAriaBraillelabel?: string | null;

  /**
   * Defines a human-readable, author-localized abbreviated description for the role of an element intended to be
   * converted into Braille.
   *
   * @see The {@link https://developer.mozilla.org/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-brailleroledescription | `aria-brailleroledescription`} attribute
   *
   * @public
   *
   * @remarks
   * HTML attribute: `control-aria-brailleroledescription`
   *
   * @privateRemarks
   * This attribute reflects the `aria-brailleroledescription` state of the internal anchor element.
   */
  @attr({ attribute: 'control-aria-brailleroledescription', mode: 'fromView' })
  controlAriaBrailleroledescription?: string | null;

  /**
   * Indicates an element is being modified and that assistive technologies MAY want to wait until the modifications are
   * complete before exposing them to the user.
   *
   * @see The {@link https://developer.mozilla.org/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-busy | `aria-busy`} attribute
   *
   * @public
   *
   * @remarks
   * HTML attribute: `control-aria-busy`
   *
   * @privateRemarks
   * This attribute reflects the `aria-busy` state of the internal anchor element.
   */
  @attr({ attribute: 'control-aria-busy', mode: 'fromView' })
  controlAriaBusy?: 'true' | 'false' | string | null;

  /**
   * Identifies the element (or elements) whose contents or presence are controlled by the current element.
   *
   * @see The {@link https://developer.mozilla.org/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-controls | `aria-controls`} attribute
   *
   * @public
   *
   * @remarks
   * HTML attribute: `control-aria-controls`
   *
   * @privateRemarks
   * This attribute reflects the `aria-controls` state of the internal anchor element.
   */
  @attr({ attribute: 'control-aria-controls', mode: 'fromView' })
  controlAriaControls?: string | null;

  /**
   * Indicates that this element represents the current item within a container or set of related elements.
   *
   * @see The {@link https://developer.mozilla.org/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-current | `aria-current`} attribute
   *
   * @public
   *
   * @remarks
   * HTML attribute: `control-aria-current`
   *
   * @privateRemarks
   * This attribute reflects the `aria-current` state of the internal anchor element.
   */
  @attr({ attribute: 'control-aria-current', mode: 'fromView' })
  controlAriaCurrent?: 'page' | 'step' | 'location' | 'date' | 'time' | 'true' | 'false' | string | null;

  /**
   * Identifies the element (or elements) that describes the element on which the attribute is set.
   *
   * @see The {@link https://developer.mozilla.org/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-describedby | `aria-describedby`} attribute
   *
   * @public
   *
   * @remarks
   * HTML attribute: `control-aria-describedby`
   *
   * @privateRemarks
   * This attribute reflects the `aria-describedby` state of the internal anchor element.
   */
  @attr({ attribute: 'control-aria-describedby', mode: 'fromView' })
  controlAriaDescribedby?: string | null;

  /**
   * Defines a string value that describes or annotates the current element.
   *
   * @see The {@link https://developer.mozilla.org/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-description | `aria-description`} attribute
   *
   * @public
   *
   * @remarks
   * HTML attribute: `control-aria-description`
   *
   * @privateRemarks
   * This attribute reflects the `aria-description` state of the internal anchor element.
   */
  @attr({ attribute: 'control-aria-description', mode: 'fromView' })
  controlAriaDescription?: string | null;

  /**
   * Identifies the element (or elements) that provide additional information related to the object.
   *
   * @see The {@link https://developer.mozilla.org/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-details | `aria-details`} attribute
   *
   * @public
   *
   * @remarks
   * HTML attribute: `control-aria-details`
   *
   * @privateRemarks
   * This attribute reflects the `aria-details` state of the internal anchor element.
   */
  @attr({ attribute: 'control-aria-details', mode: 'fromView' })
  controlAriaDetails?: string | null;

  /**
   * Identifies the next element (or elements) in an alternate reading order of content which, at the user's discretion,
   * allows assistive technology to override the general default of reading in document source order.
   *
   * @see The {@link https://developer.mozilla.org/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-flowto | `aria-flowto`} attribute
   *
   * @public
   *
   * @remarks
   * HTML attribute: `control-aria-flowto`
   *
   * @privateRemarks
   * This attribute reflects the `aria-flowto` state of the internal anchor element.
   */
  @attr({ attribute: 'control-aria-flowto', mode: 'fromView' })
  controlAriaFlowto?: string | null;

  /**
   * Indicates keyboard shortcuts that an author has implemented to activate or give focus to an element.
   *
   * @see The {@link https://developer.mozilla.org/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-keyshortcuts | `aria-keyshortcuts`} attribute
   *
   * @public
   * @remarks
   * HTML attribute: `control-aria-keyshortcuts`
   *
   * @privateRemarks
   * This attribute reflects the `aria-keyshortcuts` state of the internal anchor element.
   */
  @attr({ attribute: 'control-aria-keyshortcuts', mode: 'fromView' })
  controlAriaKeyshortcuts?: string | null;

  /**
   * Defines a string value that labels the current element.
   *
   * @see The {@link https://developer.mozilla.org/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-label | `aria-label`} attribute
   *
   * @public
   *
   * @remarks
   * HTML attribute: `control-aria-label`
   *
   * @privateRemarks
   * This attribute reflects the `aria-label` state of the internal anchor element.
   */
  @attr({ attribute: 'control-aria-label', mode: 'fromView' })
  controlAriaLabel?: string | null;

  /**
   * Identifies the element (or elements) that labels the current element.
   *
   * @see The {@link https://developer.mozilla.org/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-labelledby | `aria-labelledby`} attribute
   *
   * @public
   *
   * @remarks
   * HTML attribute: `control-aria-labelledby`
   *
   * @privateRemarks
   * This attribute reflects the `aria-labelledby` state of the internal anchor element.
   */
  @attr({ attribute: 'control-aria-labelledby', mode: 'fromView' })
  controlAriaLabelledby?: string | null;

  /**
   * Indicates that an element will be updated, and describes the types of updates the user agents, assistive
   * technologies, and user can expect from the live region.
   *
   * @see The {@link https://developer.mozilla.org/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-live | `aria-live`} attribute
   *
   * @public
   *
   * @remarks
   * HTML attribute: `control-aria-live`
   *
   * @privateRemarks
   * This attribute reflects the `aria-live` state of the internal anchor element.
   */
  @attr({ attribute: 'control-aria-live', mode: 'fromView' })
  controlAriaLive?: 'assertive' | 'off' | 'polite' | string | null;

  /**
   * Identifies an element (or elements) in order to define a visual, functional, or contextual parent/child
   * relationship between DOM elements where the DOM hierarchy cannot be used to represent the relationship.
   *
   * @see The {@link https://developer.mozilla.org/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-owns | `aria-owns`} attribute
   *
   * @public
   *
   * @remarks
   * HTML attribute: `control-aria-owns`
   *
   * @privateRemarks
   * This attribute reflects the `aria-owns` state of the internal anchor element.
   */
  @attr({ attribute: 'control-aria-owns', mode: 'fromView' })
  controlAriaOwns?: string | null;

  /**
   * Indicates what notifications the user agent will trigger when the accessibility tree within a live region is
   * modified.
   *
   * @see The {@link https://developer.mozilla.org/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-relevant | `aria-relevant`} attribute
   *
   * @public
   *
   * @remarks
   * HTML attribute: `control-aria-relevant`
   *
   * @privateRemarks
   * This attribute reflects the `aria-relevant` state of the internal anchor element.
   */
  @attr({ attribute: 'control-aria-relevant', mode: 'fromView' })
  controlAriaRelevant?: 'additions' | 'additions text' | 'all' | 'removals' | 'text' | string | null;

  /**
   * Defines a human-readable, author-localized description for the role of an element.
   *
   * @see The {@link https://developer.mozilla.org/docs/Web/Accessibility/ARIA/Attributes/aria-roledescription | `aria-roledescription`} attribute
   *
   * @public
   *
   * @remarks
   * HTML attribute: `control-aria-roledescription`
   *
   * @privateRemarks
   * This attribute reflects the `aria-roledescription` state of the internal anchor element.
   */
  @attr({ attribute: 'control-aria-roledescription', mode: 'fromView' })
  controlAriaRoledescription?: string | null;

  /**
   * Prompts the user to save the linked URL.
   *
   * @see The {@link https://developer.mozilla.org/docs/Web/HTML/Element/a#download | `download`} attribute
   *
   * @public
   * @remarks
   * HTML Attribute: `download`
   */
  @attr
  public download?: string;

  /**
   * The URL the hyperlink references.
   * @see The {@link https://developer.mozilla.org/docs/Web/HTML/Element/a#href | `href`} attribute
   *
   * @public
   * @remarks
   * HTML Attribute: `href`
   */
  @attr
  public href?: string;

  /**
   * Hints at the language of the referenced resource.
   * @see The {@link https://developer.mozilla.org/docs/Web/HTML/Element/a#hreflang | `hreflang`} attribute
   *
   * @public
   * @remarks
   * HTML Attribute: `hreflang`
   */
  @attr
  public hreflang?: string;

  /**
   * The ping attribute.
   * @see The {@link https://developer.mozilla.org/docs/Web/HTML/Element/a#ping | `ping`} attribute
   *
   * @public
   * @remarks
   * HTML Attribute: `ping`
   */
  @attr
  public ping?: string;

  /**
   * The referrerpolicy attribute.
   * See The {@link https://developer.mozilla.org/docs/Web/HTML/Element/a#referrerpolicy | `referrerpolicy`} attribute
   *
   * @public
   * @remarks
   * HTML Attribute: `referrerpolicy`
   */
  @attr
  public referrerpolicy?: string;

  /**
   * The rel attribute.
   * See The {@link https://developer.mozilla.org/docs/Web/HTML/Element/a#rel | `rel`} attribute
   *
   * @public
   * @remarks
   * HTML Attribute: `rel`
   */
  @attr
  public rel?: string;

  /**
   * The target attribute.
   * @see The {@link https://developer.mozilla.org/docs/Web/HTML/Element/a#target | `target`} attribute
   *
   * @public
   * @remarks
   * HTML Attribute: `target`
   */
  @attr
  public target?: AnchorTarget;

  /**
   * The type attribute.
   * @see The {@link https://developer.mozilla.org/docs/Web/HTML/Element/a#type | `type`} attribute
   *
   * @public
   * @remarks
   * HTML Attribute: `type`
   */
  @attr
  public type?: string;

  /**
   * Forwards programmatic activation to the native anchor when available.
   *
   * @public
   */
  public override click(): void {
    if (this.control) {
      this.control.click();
      return;
    }

    super.click();
  }

  constructor() {
    super();

    this.$fastController.subscribe(this);
  }

  public disconnectedCallback(): void {
    this.updateFocusVisibleState(false);
    super.disconnectedCallback();
  }

  /**
   * Sets the `focus-visible` state on the host element based on the internal anchor's `:focus-visible` state when
   * the internal anchor receives focus or loses it.
   *
   * @param e - the focus event
   * @internal
   */
  public focusHandler(e: Event): boolean {
    this.updateFocusVisibleState(e.type !== 'focusout' && e.type !== 'pointerdown');
    return true;
  }

  /**
   * Synchronizes navigation attributes and reflected ARIA properties to the internal anchor when the corresponding
   * properties on the host change.
   *
   * @param source - The source object that triggered the change
   * @param property - The property that changed
   * @internal
   */
  public handleChange(source?: this, property?: string) {
    if (!property) {
      return;
    }

    if (property === 'control') {
      Object.values(AnchorAttributes).forEach(attribute => {
        this.syncControlAttribute(attribute);
      });

      this.updateFocusVisibleState();

      if (this.attributeQueue) {
        // clone and clear the attribute queue before notifying each queued property, to avoid infinite loops if
        // notifications trigger more changes or if the control itself is updated
        const attributeQueue = new Set(this.attributeQueue);

        this.attributeQueue?.clear();

        attributeQueue.forEach(queuedProperty => {
          this.$fastController.notify(queuedProperty);
        });
      }

      return;
    }

    if (property in AnchorAttributes) {
      this.syncControlAttribute(property as AnchorAttributes);
      return;
    }

    const mapping = AnchorARIAElementMappings.get(property);
    if (!mapping) {
      return;
    }

    if (!this.control) {
      (this.attributeQueue ??= new Set()).add(property);
      return;
    }

    const [sourceProperty, targetProperty] = mapping;
    this.control[targetProperty] = getElementsByIdRefs(this, this[sourceProperty]);
  }

  /**
   * Writes a navigation attribute to the internal anchor immediately.
   *
   * @param attribute - The attribute to synchronize
   * @internal
   *
   * @privateRemarks
   * Template bindings update the anchor asynchronously. A native anchor reads its attributes when it is activated, so
   * changes made just before or during a click must already be on the control.
   *
   * The write goes through the active DOM policy so that URL guards (for example, `a[href]`) apply exactly as they do
   * for template bindings.
   */
  private syncControlAttribute(attribute: AnchorAttributes): void {
    if (this.control) {
      setAttributeWithPolicy(this.control, attribute, this[attribute]);
    }
  }

  /**
   * Updates the custom `focus-visible` state.
   *
   * @param showFocus - whether to show focus-visible state
   * @internal
   *
   * @privateRemarks
   * A state is used instead of `:focus-visible` itself because the host can't otherwise be conditionally styled based
   * on the internal anchor's `:focus-visible` state. See https://github.com/w3c/csswg-drafts/issues/3080
   */
  protected updateFocusVisibleState(showFocus = true): void {
    toggleState(this.elementInternals, 'focus-visible', showFocus && this.control?.matches(':focus-visible'));
  }
}
