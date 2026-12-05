import type { BasePresenceParams, AnimateOpacity } from '../../types';
import type { RotateAxis, RotatePose } from '../../atoms/rotate-atom';

export type RotateParams = BasePresenceParams &
  AnimateOpacity & {
    /**
     * The axis of rotation: 'x', 'y', or 'z'.
     * Defaults to 'z'.
     */
    axis?: RotateAxis;

    /** Rotation before entering, or the starting rotation on `.In`, in degrees. Defaults to `-90`. */
    fromAngle?: RotatePose;

    /** Rotation while present, in degrees. Defaults to `0`. Only used by the root presence component. */
    inAngle?: RotatePose;

    /** Rotation after exiting, or the ending rotation on `.Out`, in degrees. Defaults to `fromAngle` on the root, or `-90` on `.Out`. */
    toAngle?: RotatePose;
  };
