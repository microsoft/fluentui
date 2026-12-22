import type { AnimateOpacity, BasePresenceParams, PresenceDirectionalTiming } from '../../types';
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

    /** Rotation while present, in degrees. Defaults to `0`. Only configurable directly on the root presence component; directional variants inherit their configured present pose. */
    inAngle?: RotatePose;

    /** Rotation after exiting, or the ending rotation on `.Out`, in degrees. Defaults to `fromAngle` on the root, or `-90` on `.Out`. */
    toAngle?: RotatePose;
  };

/** Directional parameters accepted by `Rotate.In` (and its variants). */
export type RotateInParams = PresenceDirectionalTiming & Pick<RotateParams, 'axis' | 'fromAngle' | 'animateOpacity'>;

/** Directional parameters accepted by `Rotate.Out` (and its variants). */
export type RotateOutParams = PresenceDirectionalTiming & Pick<RotateParams, 'axis' | 'toAngle' | 'animateOpacity'>;
