import type { PresenceMotionFn } from '@fluentui/react-motion';
import { motionTokens, createPresenceComponent, createPresenceComponentVariant } from '@fluentui/react-motion';
import { fadeIn, fadeOut } from '../../atoms/fade-atom';
import { scale } from '../../atoms/scale-atom';
import type { ScaleParams } from './scale-types';

/**
 * Defines enter scale from `fromScale` to `inScale` and exit scale from `inScale` to `toScale`.
 *
 * @param duration - Time (ms) for the enter transition (scale-in). Defaults to the `durationGentle` value (250 ms).
 * @param easing - Easing curve for the enter transition (scale-in). Defaults to the `curveDecelerateMax` value.
 * @param delay - Time (ms) to delay the enter transition. Defaults to 0.
 * @param exitDuration - Time (ms) for the exit transition (scale-out). Defaults to the `durationNormal` value (200 ms).
 * @param exitEasing - Easing curve for the exit transition (scale-out). Defaults to the `curveAccelerateMax` value.
 * @param exitDelay - Time (ms) to delay the exit transition. Defaults to the `delay` param for symmetry.
 * @param fromScale - Scale before entering. Defaults to `0.9`.
 * @param inScale - Scale for the in pose. Defaults to `1`.
 * @param toScale - Scale after exiting. Defaults to `fromScale`.
 * @param outScale - Legacy alias for both endpoints. Prefer `fromScale` (and optionally `toScale`).
 * @param animateOpacity - Adds opacity from 0 to 1 on enter and 1 to 0 on exit. Defaults to `true`.
 */
const scalePresenceFn: PresenceMotionFn<ScaleParams> = ({
  duration = motionTokens.durationGentle,
  easing = motionTokens.curveDecelerateMax,
  delay = 0,
  exitDuration = motionTokens.durationNormal,
  exitEasing = motionTokens.curveAccelerateMax,
  exitDelay = delay,
  fromScale,
  inScale = 1,
  toScale,
  outScale,
  animateOpacity = true,
}) => {
  const resolvedFrom = fromScale ?? outScale ?? 0.9;
  const resolvedTo = toScale ?? outScale ?? resolvedFrom;

  const enterAtoms = [scale({ duration, easing, delay, from: resolvedFrom, to: inScale })];
  const exitAtoms = [
    scale({
      duration: exitDuration,
      easing: exitEasing,
      delay: exitDelay,
      from: inScale,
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

/** A React component that applies scale in/out transitions to its children. */
export const Scale = createPresenceComponent(scalePresenceFn);

export const ScaleSnappy = createPresenceComponentVariant(Scale, {
  duration: motionTokens.durationNormal,
  exitDuration: motionTokens.durationFast,
});

export const ScaleRelaxed = createPresenceComponentVariant(Scale, {
  duration: motionTokens.durationSlow,
  exitDuration: motionTokens.durationGentle,
});
