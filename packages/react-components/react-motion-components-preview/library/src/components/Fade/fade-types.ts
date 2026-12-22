import type { BasePresenceParams, PresenceDirectionalTiming } from '../../types';
import type { FadePose } from '../../atoms/fade-atom';

export type FadeParams = BasePresenceParams & {
  /** Opacity before entering, or the starting opacity on `.In`. Defaults to `0`. */
  fromOpacity?: FadePose;

  /** Opacity while present. Defaults to `1`. Only configurable directly on the root presence component; directional variants inherit their configured present pose. */
  inOpacity?: FadePose;

  /** Opacity after exiting, or the ending opacity on `.Out`. Defaults to `fromOpacity` on the root, or `0` on `.Out`. */
  toOpacity?: FadePose;
};

/** Directional parameters accepted by `Fade.In` (and its variants). */
export type FadeInParams = PresenceDirectionalTiming & Pick<FadeParams, 'fromOpacity'>;

/** Directional parameters accepted by `Fade.Out` (and its variants). */
export type FadeOutParams = PresenceDirectionalTiming & Pick<FadeParams, 'toOpacity'>;
