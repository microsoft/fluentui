import type { BasePresenceParams, AnimateOpacity } from '../../types';
import type { BlurPose } from '../../atoms/blur-atom';

export type BlurParams = BasePresenceParams &
  AnimateOpacity & {
    /** Blur before entering. Defaults to `'10px'`. */
    fromRadius?: BlurPose;

    /** Blur while present. Defaults to `'0px'`. */
    inRadius?: BlurPose;

    /** Blur after exiting. Defaults to `fromRadius`. */
    toRadius?: BlurPose;

    /** Legacy alias for both endpoints. Prefer `fromRadius` (and optionally `toRadius`). */
    outRadius?: BlurPose;
  };
