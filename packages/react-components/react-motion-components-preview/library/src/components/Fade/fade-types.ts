import type { BasePresenceParams } from '../../types';
import type { FadePose } from '../../atoms/fade-atom';

export type FadeParams = BasePresenceParams & {
  /** Opacity before entering, or the starting opacity on `.In`. Defaults to `0`. */
  fromOpacity?: FadePose;

  /** Opacity while present. Defaults to `1`. Only used by the root presence component. */
  inOpacity?: FadePose;

  /** Opacity after exiting, or the ending opacity on `.Out`. Defaults to `fromOpacity` on the root, or `0` on `.Out`. */
  toOpacity?: FadePose;
};
