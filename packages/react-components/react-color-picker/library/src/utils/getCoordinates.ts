import { clamp } from '@fluentui/react-utilities';

/**
 * Calculates the normalized coordinates of a mouse event relative to a given HTML element.
 *
 * @param element - The HTML element to calculate the coordinates relative to.
 * @param event - The mouse event containing the clientX and clientY properties.
 * @param dir - The text direction. In RTL the x axis is mirrored, so x grows from right to left.
 * @returns An object containing the normalized x and y coordinates, clamped between 0 and 1,
 * or `null` when the element has no size (e.g. hidden) and coordinates cannot be computed.
 */
export function getCoordinates(
  element: HTMLElement,
  event: PointerEvent,
  dir: 'ltr' | 'rtl' = 'ltr',
): { x: number; y: number } | null {
  const rect = element.getBoundingClientRect();

  // Avoid NaN/Infinity from dividing by a zero dimension.
  if (rect.width === 0 || rect.height === 0) {
    return null;
  }

  const offsetX = dir === 'rtl' ? rect.left + rect.width - event.clientX : event.clientX - rect.left;
  const newX = roundTwoDecimal(offsetX / rect.width);
  const newY = roundTwoDecimal(1 - (event.clientY - rect.top) / rect.height);

  return {
    x: clamp(newX, 0, 1),
    y: clamp(newY, 0, 1),
  };
}

/**
 * Rounds a given number to two decimal places.
 *
 * @param num - The number to be rounded.
 * @returns The number rounded to two decimal places.
 */
export function roundTwoDecimal(num: number): number {
  return Math.round(num * 100) / 100;
}
