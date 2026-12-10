/* eslint-disable no-bitwise -- the sides are indices, of which XOR 1 is the opposite one */
import { fromPhysicalPlacement } from '@fluentui/react-positioning';
import type { Alignment, Position, PositioningProps, PositioningShorthandValue } from '@fluentui/react-positioning';
import type { LogicalAlignment } from '../types';
import { ABOVE, AFTER, BEFORE, BELOW, CENTER, END, PHYSICAL_SIDES, START } from '../constants';

const OPPOSITES = [...PHYSICAL_SIDES, START, END];
/** The opposite of a physical side or of an alignment (e.g. `bottom` of `top`, `end` of `start`) */
export const opposite = (name: string): string => OPPOSITES[OPPOSITES.indexOf(name) ^ 1];

/** Whether a position is on the block axis (`above` and `below`) */
export const isBlockPosition = (position: string): boolean => position === ABOVE || position === BELOW;

export function normalizeAlign(raw: string): LogicalAlignment {
  if (raw === START || raw === CENTER || raw === END) {
    return raw;
  }

  return raw === 'top' ? START : raw === 'bottom' ? END : CENTER;
}

/**
 * Normalizes an alignment in the format of `@fluentui/react-positioning`, which centers an alignment of the other axis
 * than the position's: `start` and `end` only align `above` and `below`, `top` and `bottom` only `before` and `after`.
 */
export function normalizeFloatingAlign(position: Position, align: Alignment): LogicalAlignment {
  const block = isBlockPosition(position);
  const alignedVertically = /^[tb]/.test(align);

  return block === alignedVertically ? CENTER : normalizeAlign(align);
}

/**
 * Maps (position, align) into the placement value used for the `data-placement`
 * attribute. Center alignment renders as the bare position; horizontal positions
 * (`before`/`after`) render their alignment as physical (`top`/`bottom`) to
 * match react-positioning's convention.
 */
export function getPlacementString(position: Position, align: Alignment): PositioningShorthandValue {
  const logical = normalizeAlign(align);

  if (logical === CENTER) {
    return position;
  }

  if (position === BEFORE || position === AFTER) {
    return `${position}-${logical === START ? 'top' : 'bottom'}`;
  }

  return `${position}-${logical}`;
}

export function shorthandToPositionArea(shorthand: PositioningShorthandValue): string {
  const [position, align = CENTER] = shorthand.split('-') as [Position, string?];
  return getPositionArea(position, normalizeAlign(align));
}

export function getPositionArea(position: Position, align: LogicalAlignment): string {
  const block = isBlockPosition(position);
  const area = `${block ? 'block' : 'inline'}-${position === ABOVE || position === BEFORE ? 'start' : 'end'}`;

  return align === CENTER ? area : `${area} span-${block ? 'inline' : 'block'}-${opposite(align)}`;
}

/**
 * Swaps the `start` and `end` alignment of a placement or shorthand on the block axis (e.g. `bottom-start` or
 * `below-start`), to resolve it against the other inline direction. Other placements are returned as they are.
 */
export function mirrorInlineAlignment<T extends string>(placement: T): T {
  const [side, align] = placement.split('-');
  return (
    (align === START || align === END) && /^(top|bottom|above|below)$/.test(side)
      ? `${side}-${opposite(align)}`
      : placement
  ) as T;
}

type Side = 'top' | 'right' | 'bottom' | 'left';
type FloatingPlacement = Parameters<NonNullable<PositioningProps['onPositioningEnd']>>[0]['detail']['placement'];

/**
 * Maps a placement of `@fluentui/react-positioning` into the physical `data-placement` value: its side is physical,
 * and its alignment is logical on the inline axis.
 */
export function fromFloatingPlacement(placement: FloatingPlacement, rtl: boolean): PositioningShorthandValue {
  const [side, align] = placement.split('-') as [Side, 'start' | 'end' | undefined];
  const swap = rtl && align && /^[tb]/.test(side);
  const { position, alignment = CENTER } = fromPhysicalPlacement(
    side,
    swap ? (opposite(align) as typeof align) : align,
  );

  return getPlacementString(position, alignment);
}
