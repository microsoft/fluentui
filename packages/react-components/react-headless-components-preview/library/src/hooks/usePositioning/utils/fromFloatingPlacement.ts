import { fromPhysicalPlacement } from '@fluentui/react-positioning';
import type { PositioningProps, PositioningShorthandValue } from '@fluentui/react-positioning';
import { CENTER } from '../constants';
import { getPlacementString, opposite } from './placement';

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
