import { DOM, DOMAspect, type DOMSink } from '@microsoft/fast-element';

/**
 * Sets or removes an attribute through the active FAST DOM policy, so that imperative writes receive the same sink
 * guards (for example, URL protocol filtering) as template attribute bindings.
 *
 * @param element - the element to write to
 * @param attribute - the attribute name
 * @param value - the attribute value; `null` or `undefined` removes the attribute
 * @internal
 */
export function setAttributeWithPolicy(element: HTMLElement, attribute: string, value: unknown): void {
  DOM.policy.protect(
    element.localName,
    DOMAspect.attribute,
    attribute,
    DOM.setAttribute as DOMSink,
  )(element, attribute, value);
}
