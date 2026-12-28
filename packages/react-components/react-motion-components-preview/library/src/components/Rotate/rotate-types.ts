import type { BasePresenceParams, AnimateOpacity } from '../../types';
import type { RotateAxis, RotatePose } from '../../atoms/rotate-atom';

export type RotateParams = BasePresenceParams &
  AnimateOpacity & {
    /**
     * The axis of rotation: 'x', 'y', or 'z'.
     * Defaults to 'z'.
     */
    axis?: RotateAxis;

    /** Rotation angle before entering, in degrees. Defaults to `-90`. */
    fromAngle?: RotatePose;

    /** Rotation angle while present, in degrees. Defaults to `0`. */
    inAngle?: RotatePose;

    /** Rotation angle after exiting, in degrees. Defaults to `fromAngle`. */
    toAngle?: RotatePose;

    /** Legacy alias for both endpoints, in degrees. Prefer `fromAngle` (and optionally `toAngle`). */
    outAngle?: RotatePose;
  };
