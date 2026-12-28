import type { BasePresenceParams } from '../../types';
import type { FadePose } from '../../atoms/fade-atom';

export type FadeParams = BasePresenceParams & {
  /** Opacity before entering. Defaults to `0`. */
  fromOpacity?: FadePose;

  /** Opacity while present. Defaults to `1`. */
  inOpacity?: FadePose;

  /** Opacity after exiting. Defaults to `fromOpacity`. */
  toOpacity?: FadePose;

  /** Legacy alias for both endpoints. Prefer `fromOpacity` (and optionally `toOpacity`). */
  outOpacity?: FadePose;
};
