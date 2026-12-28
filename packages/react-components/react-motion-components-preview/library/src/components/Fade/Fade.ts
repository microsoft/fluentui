import type { PresenceMotionFn } from '@fluentui/react-motion';
import { motionTokens, createPresenceComponent, createPresenceComponentVariant } from '@fluentui/react-motion';
import { fade } from '../../atoms/fade-atom';
import type { FadeParams } from './fade-types';

/**
 * Defines enter opacity from `fromOpacity` to `inOpacity` and exit opacity from `inOpacity` to `toOpacity`.
 *
 * @param duration - Time (ms) for the enter transition (fade-in). Defaults to the `durationNormal` value (200 ms).
 * @param easing - Easing curve for the enter transition (fade-in). Defaults to the `curveEasyEase` value.
 * @param delay - Time (ms) to delay the enter transition. Defaults to 0.
 * @param exitDuration - Time (ms) for the exit transition (fade-out). Defaults to the `duration` param for symmetry.
 * @param exitEasing - Easing curve for the exit transition (fade-out). Defaults to the `easing` param for symmetry.
 * @param exitDelay - Time (ms) to delay the exit transition. Defaults to the `delay` param for symmetry.
 * @param fromOpacity - Opacity before entering. Defaults to 0.
 * @param inOpacity - Opacity for the in pose. Defaults to 1.
 * @param toOpacity - Opacity after exiting. Defaults to `fromOpacity`.
 * @param outOpacity - Legacy alias for both endpoints. Prefer `fromOpacity` (and optionally `toOpacity`).
 */
export const fadePresenceFn: PresenceMotionFn<FadeParams> = ({
  duration = motionTokens.durationNormal,
  easing = motionTokens.curveEasyEase,
  delay = 0,
  exitDuration = duration,
  exitEasing = easing,
  exitDelay = delay,
  fromOpacity,
  inOpacity = 1,
  toOpacity,
  outOpacity,
}) => {
  const resolvedFrom = fromOpacity ?? outOpacity ?? 0;
  const resolvedTo = toOpacity ?? outOpacity ?? resolvedFrom;

  return {
    enter: fade({ duration, easing, delay, from: resolvedFrom, to: inOpacity }),
    exit: fade({
      duration: exitDuration,
      easing: exitEasing,
      delay: exitDelay,
      from: inOpacity,
      to: resolvedTo,
    }),
  };
};

/** A React component that applies fade in/out transitions to its children. */
export const Fade = createPresenceComponent(fadePresenceFn);

export const FadeSnappy = createPresenceComponentVariant(Fade, { duration: motionTokens.durationFast });

export const FadeRelaxed = createPresenceComponentVariant(Fade, { duration: motionTokens.durationGentle });
