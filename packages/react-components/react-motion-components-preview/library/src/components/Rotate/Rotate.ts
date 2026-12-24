import type { AtomMotion, PresenceMotionFn } from '@fluentui/react-motion';
import { createPresenceComponent, motionTokens } from '@fluentui/react-motion';
import { fadeIn, fadeOut } from '../../atoms/fade-atom';
import { rotate } from '../../atoms/rotate-atom';
import type { RotateParams } from './rotate-types';

/**
 * Defines enter rotation from `fromAngle` to `inAngle` and exit rotation from `inAngle` to `toAngle`.
 *
 * @param duration - Time (ms) for the enter transition (rotate-in). Defaults to the `durationGentle` value.
 * @param easing - Easing curve for the enter transition (rotate-in). Defaults to the `curveDecelerateMax` value.
 * @param delay - Time (ms) to delay the enter transition. Defaults to 0.
 * @param exitDuration - Time (ms) for the exit transition (rotate-out). Defaults to the `duration` param for symmetry.
 * @param exitEasing - Easing curve for the exit transition (rotate-out). Defaults to the `curveAccelerateMax` value.
 * @param exitDelay - Time (ms) to delay the exit transition. Defaults to the `delay` param for symmetry.
 * @param axis - The axis of rotation: 'x', 'y', or 'z'. Defaults to 'z'.
 * @param fromAngle - Rotation angle before entering, in degrees. Defaults to `-90`.
 * @param inAngle - Rotation angle while present, in degrees. Defaults to `0`.
 * @param toAngle - Rotation angle after exiting, in degrees. Defaults to `fromAngle`.
 * @param outAngle - Legacy alias for both endpoints, in degrees. Prefer `fromAngle` (and optionally `toAngle`).
 * @param animateOpacity - Adds opacity from 0 to 1 on enter and 1 to 0 on exit. Defaults to `true`.
 */
const rotatePresenceFn: PresenceMotionFn<RotateParams> = ({
  duration = motionTokens.durationGentle,
  easing = motionTokens.curveDecelerateMax,
  delay = 0,
  exitDuration = duration,
  exitEasing = motionTokens.curveAccelerateMax,
  exitDelay = delay,
  axis = 'z',
  fromAngle,
  inAngle = 0,
  toAngle,
  outAngle,
  animateOpacity = true,
}: RotateParams) => {
  const resolvedFrom = fromAngle ?? outAngle ?? -90;
  const resolvedTo = toAngle ?? outAngle ?? resolvedFrom;

  const enterAtoms: AtomMotion[] = [
    rotate({
      duration,
      easing,
      delay,
      axis,
      from: resolvedFrom,
      to: inAngle,
    }),
  ];

  const exitAtoms: AtomMotion[] = [
    rotate({
      duration: exitDuration,
      easing: exitEasing,
      delay: exitDelay,
      axis,
      from: inAngle,
      to: resolvedTo,
    }),
  ];

  if (animateOpacity) {
    enterAtoms.push(fadeIn({ duration, easing, delay }));
    exitAtoms.push(fadeOut({ duration: exitDuration, easing: exitEasing, delay: exitDelay }));
  }

  return {
    enter: enterAtoms,
    exit: exitAtoms,
  };
};

// Create a presence motion component to rotate an element around a single axis (x, y, or z).
export const Rotate = createPresenceComponent(rotatePresenceFn);
