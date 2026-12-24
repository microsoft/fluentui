import type { PresenceMotionFn } from '@fluentui/react-motion';
import { motionTokens, createPresenceComponent } from '@fluentui/react-motion';
import { fadeIn, fadeOut } from '../../atoms/fade-atom';
import { blur } from '../../atoms/blur-atom';
import type { BlurParams } from './blur-types';

/**
 * Defines enter blur from `fromRadius` to `inRadius` and exit blur from `inRadius` to `toRadius`.
 *
 * @param duration - Time (ms) for the enter transition (blur-in). Defaults to the `durationSlow` value (300 ms).
 * @param easing - Easing curve for the enter transition (blur-in). Defaults to the `curveDecelerateMin` value.
 * @param delay - Time (ms) to delay the enter transition. Defaults to 0.
 * @param exitDuration - Time (ms) for the exit transition (blur-out). Defaults to the `duration` param for symmetry.
 * @param exitEasing - Easing curve for the exit transition (blur-out). Defaults to the `curveAccelerateMin` value.
 * @param exitDelay - Time (ms) to delay the exit transition. Defaults to the `delay` param for symmetry.
 * @param fromRadius - Blur before entering. Defaults to `'10px'`.
 * @param inRadius - Blur while present. Defaults to `'0px'`.
 * @param toRadius - Blur after exiting. Defaults to `fromRadius`.
 * @param outRadius - Legacy alias for both endpoints. Prefer `fromRadius` (and optionally `toRadius`).
 * @param animateOpacity - Adds opacity from 0 to 1 on enter and 1 to 0 on exit. Defaults to `true`.
 */
const blurPresenceFn: PresenceMotionFn<BlurParams> = ({
  duration = motionTokens.durationSlow,
  easing = motionTokens.curveDecelerateMin,
  delay = 0,
  exitDuration = duration,
  exitEasing = motionTokens.curveAccelerateMin,
  exitDelay = delay,
  fromRadius,
  inRadius = '0px',
  toRadius,
  outRadius,
  animateOpacity = true,
}) => {
  const resolvedFrom = fromRadius ?? outRadius ?? '10px';
  const resolvedTo = toRadius ?? outRadius ?? resolvedFrom;

  const enterAtoms = [blur({ duration, easing, delay, from: resolvedFrom, to: inRadius })];
  const exitAtoms = [
    blur({
      duration: exitDuration,
      easing: exitEasing,
      delay: exitDelay,
      from: inRadius,
      to: resolvedTo,
    }),
  ];

  // Only add fade atoms if animateOpacity is true.
  if (animateOpacity) {
    enterAtoms.push(fadeIn({ duration, easing, delay }));
    exitAtoms.push(fadeOut({ duration: exitDuration, easing: exitEasing, delay: exitDelay }));
  }

  return {
    enter: enterAtoms,
    exit: exitAtoms,
  };
};

/** A React component that applies blur in/out transitions to its children. */
export const Blur = createPresenceComponent(blurPresenceFn);
