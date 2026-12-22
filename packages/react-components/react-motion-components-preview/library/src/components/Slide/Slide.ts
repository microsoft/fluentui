import type { PresenceMotionFn } from '@fluentui/react-motion';
import { motionTokens, createPresenceComponent, createPresenceComponentVariant } from '@fluentui/react-motion';
import { fadeIn, fadeOut } from '../../atoms/fade-atom';
import { slide } from '../../atoms/slide-atom';
import { mapDirectionalTimingIn, mapDirectionalTimingOut } from '../mapDirectionalTiming';
import type { SlideInParams, SlideOutParams, SlideParams } from './slide-types';

/**
 * Defines enter translation from `(fromX, fromY)` to `(inX, inY)` and exit translation to `(toX, toY)`.
 *
 * @param duration - Time (ms) for the enter transition (slide-in). Defaults to the `durationNormal` value (200 ms).
 * @param easing - Easing curve for the enter transition (slide-in). Defaults to the `curveDecelerateMid` value.
 * @param delay - Time (ms) to delay the enter transition. Defaults to 0.
 * @param exitDuration - Time (ms) for the exit transition (slide-out). Defaults to the `duration` param for symmetry.
 * @param exitEasing - Easing curve for the exit transition (slide-out). Defaults to the `curveAccelerateMid` value.
 * @param exitDelay - Time (ms) to delay the exit transition. Defaults to the `delay` param for symmetry.
 * @param fromX - X translate before entering. Defaults to `'0px'`.
 * @param fromY - Y translate before entering. Defaults to `'0px'`.
 * @param inX - X translate for the in pose. Defaults to `'0px'`.
 * @param inY - Y translate for the in pose. Defaults to `'0px'`.
 * @param toX - X translate after exiting. Defaults to `fromX` when neither destination axis is authored; otherwise `'0px'`.
 * @param toY - Y translate after exiting. Defaults to `fromY` when neither destination axis is authored; otherwise `'0px'`.
 * @param animateOpacity - Adds opacity from 0 to 1 on enter and 1 to 0 on exit. Defaults to `true`.
 */
const slidePresenceFn: PresenceMotionFn<SlideParams> = ({
  duration = motionTokens.durationNormal,
  easing = motionTokens.curveDecelerateMid,
  delay = 0,
  exitDuration = duration,
  exitEasing = motionTokens.curveAccelerateMid,
  exitDelay = delay,
  fromX = '0px',
  fromY = '0px',
  inX = '0px',
  inY = '0px',
  toX,
  toY,
  animateOpacity = true,
}) => {
  const hasExplicitTo = toX !== undefined || toY !== undefined;
  const resolvedToX = hasExplicitTo ? toX ?? '0px' : fromX;
  const resolvedToY = hasExplicitTo ? toY ?? '0px' : fromY;

  const fromPose = { x: fromX, y: fromY };
  const inPose = { x: inX, y: inY };
  const toPose = { x: resolvedToX, y: resolvedToY };

  const enterAtoms = [slide({ duration, easing, delay, from: fromPose, to: inPose })];
  const exitAtoms = [
    slide({
      duration: exitDuration,
      easing: exitEasing,
      delay: exitDelay,
      from: inPose,
      to: toPose,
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

const mapSlideInParams = (params: SlideInParams): SlideParams => {
  const mapped: SlideParams = mapDirectionalTimingIn(params);
  if (params.fromX !== undefined) {
    mapped.fromX = params.fromX;
  }
  if (params.fromY !== undefined) {
    mapped.fromY = params.fromY;
  }
  if (params.animateOpacity !== undefined) {
    mapped.animateOpacity = params.animateOpacity;
  }
  return mapped;
};

const mapSlideOutParams = (params: SlideOutParams): SlideParams => {
  const mapped: SlideParams = mapDirectionalTimingOut(params);
  if (params.toX !== undefined) {
    mapped.toX = params.toX;
  }
  if (params.toY !== undefined) {
    mapped.toY = params.toY;
  }
  if (params.animateOpacity !== undefined) {
    mapped.animateOpacity = params.animateOpacity;
  }
  return mapped;
};

/**
 * Animates a child's presence from `(fromX, fromY)` to `(inX, inY)` on enter and to `(toX, toY)` on exit.
 * Omitted exit endpoints return to the entrance position; when either destination axis is authored,
 * the omitted destination axis defaults to `'0px'` instead of leaking `from*`.
 * Opacity animates from 0 to 1 on enter and 1 to 0 on exit, unless `animateOpacity` is false.
 * `Slide.In` plays once on mount from `(fromX, fromY)` to the present pose (`(0px, 0px)`, or a variant's `(inX, inY)`);
 * `Slide.Out` plays once from the present pose to `(toX, toY)`. `inX`/`inY` are root-only.
 */
export const Slide = createPresenceComponent(slidePresenceFn, {
  mapInParams: mapSlideInParams,
  mapOutParams: mapSlideOutParams,
});

/** Slide with `curveDecelerateMax` for enter and `curveAccelerateMax` for exit; durations remain 200 ms. */
export const SlideSnappy = createPresenceComponentVariant(Slide, {
  easing: motionTokens.curveDecelerateMax,
  exitEasing: motionTokens.curveAccelerateMax,
});

/** Slide with `durationGentle` (250 ms) for both enter and exit. */
export const SlideRelaxed = createPresenceComponentVariant(Slide, {
  duration: motionTokens.durationGentle,
});
