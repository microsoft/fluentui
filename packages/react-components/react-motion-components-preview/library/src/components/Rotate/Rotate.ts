import type { AtomMotion, PresenceMotionFn } from '@fluentui/react-motion';
import { createPresenceComponent, motionTokens } from '@fluentui/react-motion';
import { fadeIn, fadeOut } from '../../atoms/fade-atom';
import { rotate } from '../../atoms/rotate-atom';
import { mapDirectionalTimingIn, mapDirectionalTimingOut } from '../mapDirectionalTiming';
import type { RotateInParams, RotateOutParams, RotateParams } from './rotate-types';

/**
 * Defines enter rotation from `fromAngle` to `inAngle` and exit rotation from `inAngle` to `toAngle`.
 *
 * @param duration - Time (ms) for the enter transition. Defaults to `durationGentle` (250 ms).
 * @param easing - Easing curve for the enter transition (rotate-in). Defaults to the `curveDecelerateMax` value.
 * @param delay - Time (ms) to delay the enter transition. Defaults to 0.
 * @param exitDuration - Time (ms) for the exit transition (rotate-out). Defaults to the `duration` param for symmetry.
 * @param exitEasing - Easing curve for the exit transition (rotate-out). Defaults to the `curveAccelerateMax` value.
 * @param exitDelay - Time (ms) to delay the exit transition. Defaults to the `delay` param for symmetry.
 * @param axis - The axis of rotation: 'x', 'y', or 'z'. Defaults to 'z'.
 * @param fromAngle - Rotation before entering, in degrees. Defaults to -90.
 * @param inAngle - Rotation while present, in degrees. Defaults to 0.
 * @param toAngle - Rotation after exiting, in degrees. Defaults to `fromAngle`.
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
  fromAngle = -90,
  inAngle = 0,
  toAngle = fromAngle,
  animateOpacity = true,
}) => {
  const enterAtoms: AtomMotion[] = [
    rotate({
      duration,
      easing,
      delay,
      axis,
      from: fromAngle,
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
      to: toAngle,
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

const mapRotateInParams = (params: RotateInParams): RotateParams => {
  const mapped: RotateParams = mapDirectionalTimingIn(params);
  if (params.axis !== undefined) {
    mapped.axis = params.axis;
  }
  if (params.fromAngle !== undefined) {
    mapped.fromAngle = params.fromAngle;
  }
  if (params.animateOpacity !== undefined) {
    mapped.animateOpacity = params.animateOpacity;
  }
  return mapped;
};

const mapRotateOutParams = (params: RotateOutParams): RotateParams => {
  const mapped: RotateParams = mapDirectionalTimingOut(params);
  if (params.axis !== undefined) {
    mapped.axis = params.axis;
  }
  if (params.toAngle !== undefined) {
    mapped.toAngle = params.toAngle;
  }
  if (params.animateOpacity !== undefined) {
    mapped.animateOpacity = params.animateOpacity;
  }
  return mapped;
};

/**
 * Animates presence from `fromAngle` to `inAngle` on enter and from `inAngle` to `toAngle` on exit.
 * The default exit returns to `fromAngle`. Angles are in degrees around `axis` (default `'z'`).
 * Opacity also animates from 0 to 1 on enter and 1 to 0 on exit unless `animateOpacity` is false.
 * `Rotate.In` plays once on mount from `fromAngle` to the present angle (`0`, or a variant's `inAngle`);
 * `Rotate.Out` plays once from the present angle to `toAngle`. `inAngle` is root-only.
 */
export const Rotate = createPresenceComponent(rotatePresenceFn, {
  mapInParams: mapRotateInParams,
  mapOutParams: mapRotateOutParams,
});
