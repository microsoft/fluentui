import type * as React from 'react';

/**
 * Checks if a React element has all of the specified props explicitly provided.
 *
 * - Exported for testing purposes
 *
 * @param element - React element to inspect
 * @param props - Array of prop names to verify presence on the element
 * @returns true if all props exist on element.props, false otherwise
 *
 * @internal
 */

/**
 * Checks if a React element is a motion component created by createMotionComponent.
 * Motion components are detected by the presence of the MOTION_DEFINITION symbol on the component.
 *
 * - Exported for testing purposes
 *
 * @param element - React element to inspect
 * @returns true when the element's type contains the MOTION_DEFINITION symbol
 *
 * **Note:** This is a heuristic detection. Motion components may or may not support
 * specific props like `delay` or `visible` depending on their implementation.
 *
 * @internal
 */
export function isMotionComponent(element: React.ReactElement): boolean {
  if (!element?.type || typeof element.type !== 'function') {
    return false;
  }

  // Check if the component has the MOTION_DEFINITION symbol (internal to createMotionComponent)
  const symbols = Object.getOwnPropertySymbols(element.type);
  return symbols.some(sym => sym.description === 'MOTION_DEFINITION');
}

/**
 * Checks if a React element is a presence motion component by looking for the PRESENCE_MOTION_DEFINITION symbol.
 * This symbol is added internally by createPresenceComponent and provides reliable detection.
 *
 * - Exported for testing purposes
 *
 * @param element - React element to inspect
 * @returns true when the element's type contains the PRESENCE_MOTION_DEFINITION symbol
 *
 * **Presence components** (like Fade, Scale, Slide) are guaranteed to support both `visible` and `delay` props.
 *
 * @internal
 */
export function isPresenceComponent(element: React.ReactElement): boolean {
  if (!element?.type || typeof element.type !== 'function') {
    return false;
  }

  // Check if the component has the PRESENCE_MOTION_DEFINITION symbol (internal to createPresenceComponent)
  const symbols = Object.getOwnPropertySymbols(element.type);
  return symbols.some(sym => sym.description === 'PRESENCE_MOTION_DEFINITION');
}

/**
 * Detects components that are candidates for native delay staggering (`delayMode="delayProp"`).
 *
 * - Exported for testing purposes
 *
 * @param element - React element to inspect
 * @returns true when the element is a presence component or motion component
 *
 * **Auto-detection includes:**
 * - Presence components (`Fade`, `Scale`, etc.) - receive `delay` on enter and `exitDelay` on exit
 * - One-way motion components (`.In`/`.Out` variants and `createMotionComponent` outputs) - receive `delay` on enter, and both `delay` and `exitDelay` on exit so both adapted `.Out` components and legacy non-adapted `.Out` components receive the staggered delay
 *
 * Detection is heuristic for custom motion definitions, which must consume the appropriate parameter.
 *
 * **When to override:** If auto-detection is incorrect, pass an explicit `delayMode` prop on `Stagger`.
 * For example, custom motion components that do not accept `delay` should use `delayMode="timing"`.
 *
 * @internal
 */
export function acceptsDelayProps(element: React.ReactElement): boolean {
  return isPresenceComponent(element) || isMotionComponent(element);
}

/**
 * Checks if a React element accepts a `visible` prop based on its presence component marker.
 *
 * - Exported for testing purposes
 *
 * @param element - React element to inspect
 * @returns true when the element is a presence component created by `createPresenceComponent`
 *
 * **When to override:** If auto-detection is incorrect, pass an explicit `hideMode` prop on `Stagger`.
 * For example, custom components that do not support `visible` should use `hideMode="visibilityStyle"` or `hideMode="unmount"`.
 *
 * @internal
 */
export function acceptsVisibleProp(element: React.ReactElement): boolean {
  return isPresenceComponent(element);
}
