import { DOM, DOMAspect, type DOMSink } from '@microsoft/fast-element';

/**
 * Writes an attribute through the active DOM policy, using the same guard lookup as an attribute binding in a template.
 * A `null` or `undefined` value removes the attribute.
 *
 * @param target - The element to write the attribute to
 * @param name - The attribute name
 * @param value - The attribute value
 * @internal
 */
export function setPolicedAttribute(target: Element, name: string, value: string | null | undefined): void {
  // The policy is read on each write, since an application can set it after this module is loaded.
  const sink = DOM.policy.protect(target.tagName, DOMAspect.attribute, name, DOM.setAttribute as DOMSink);
  sink(target, name, value);
}

/**
 * Same as `setPolicedAttribute()`, for boolean attributes. A falsy value removes the attribute.
 *
 * @param target - The element to write the attribute to
 * @param name - The attribute name
 * @param value - Whether the attribute is present
 * @internal
 */
export function setPolicedBooleanAttribute(target: Element, name: string, value: boolean | undefined): void {
  const sink = DOM.policy.protect(target.tagName, DOMAspect.booleanAttribute, name, DOM.setBooleanAttribute as DOMSink);
  sink(target, name, value);
}
