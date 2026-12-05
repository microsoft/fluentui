import type { BasePresenceParams, AnimateOpacity } from '../../types';
import type { BlurPose } from '../../atoms/blur-atom';

export type BlurParams = BasePresenceParams &
  AnimateOpacity & {
    /** Blur before entering, or the starting blur on `.In`. Defaults to `'10px'`. */
    fromRadius?: BlurPose;

    /** Blur while present. Defaults to `'0px'`. Only used by the root presence component. */
    inRadius?: BlurPose;

    /** Blur after exiting, or the ending blur on `.Out`. Defaults to `fromRadius` on the root, or `'10px'` on `.Out`. */
    toRadius?: BlurPose;
  };
