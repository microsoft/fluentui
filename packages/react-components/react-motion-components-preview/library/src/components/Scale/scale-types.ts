import type { AnimateOpacity, BasePresenceParams, PresenceDirectionalTiming } from '../../types';
import type { ScalePose } from '../../atoms/scale-atom';

export type ScaleParams = BasePresenceParams &
  AnimateOpacity & {
    /** Scale before entering, or the starting scale on `.In`. Defaults to `0.9`. */
    fromScale?: ScalePose;

    /** Scale while present. Defaults to `1`. Only used by the root presence component. */
    inScale?: ScalePose;

    /** Scale after exiting, or the ending scale on `.Out`. Defaults to `fromScale` on the root, or `0.9` on `.Out`. */
    toScale?: ScalePose;
  };

/** Directional parameters accepted by `Scale.In` (and its variants). */
export type ScaleInParams = PresenceDirectionalTiming & Pick<ScaleParams, 'fromScale' | 'animateOpacity'>;

/** Directional parameters accepted by `Scale.Out` (and its variants). */
export type ScaleOutParams = PresenceDirectionalTiming & Pick<ScaleParams, 'toScale' | 'animateOpacity'>;
