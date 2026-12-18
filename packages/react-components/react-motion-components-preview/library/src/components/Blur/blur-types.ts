import type { AnimateOpacity, BasePresenceParams, PresenceDirectionalTiming } from '../../types';
import type { BlurPose } from '../../atoms/blur-atom';

export type BlurParams = BasePresenceParams &
  AnimateOpacity & {
    /** Blur before entering, or the starting blur on `.In`. Defaults to `'10px'`. */
    fromRadius?: BlurPose;

    /** Blur while present. Defaults to `'0px'`. Only configurable directly on the root presence component; directional variants inherit their configured present pose. */
    inRadius?: BlurPose;

    /** Blur after exiting, or the ending blur on `.Out`. Defaults to `fromRadius` on the root, or `'10px'` on `.Out`. */
    toRadius?: BlurPose;
  };

/** Directional parameters accepted by `Blur.In` (and its variants). */
export type BlurInParams = PresenceDirectionalTiming & Pick<BlurParams, 'fromRadius' | 'animateOpacity'>;

/** Directional parameters accepted by `Blur.Out` (and its variants). */
export type BlurOutParams = PresenceDirectionalTiming & Pick<BlurParams, 'toRadius' | 'animateOpacity'>;
