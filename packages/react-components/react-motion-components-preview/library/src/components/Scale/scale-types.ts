import type { BasePresenceParams, AnimateOpacity } from '../../types';
import type { ScalePose } from '../../atoms/scale-atom';

export type ScaleParams = BasePresenceParams &
  AnimateOpacity & {
    /** Scale before entering. Defaults to `0.9`. */
    fromScale?: ScalePose;

    /** Scale while present. Defaults to `1`. */
    inScale?: ScalePose;

    /** Scale after exiting. Defaults to `fromScale`. */
    toScale?: ScalePose;

    /** Legacy alias for both endpoints. Prefer `fromScale` (and optionally `toScale`). */
    outScale?: ScalePose;
  };
