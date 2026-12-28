import type { PresenceMotionFn } from '@fluentui/react-motion';
import { motionTokens, createPresenceComponent, createPresenceComponentVariant } from '@fluentui/react-motion';
import { fadeIn, fadeOut } from '../../atoms/fade-atom';
import { slide } from '../../atoms/slide-atom';
import type { SlideParams } from './slide-types';

/**
 * Defines enter translate from `(fromX, fromY)` to `(inX, inY)` and exit translate from `(inX, inY)` to `(toX, toY)`.
 *
 * @param duration - Time (ms) for the enter transition (slide-in). Defaults to the `durationNormal` value (200 ms).
 * @param easing - Easing curve for the enter transition (slide-in). Defaults to the `curveDecelerateMid` value.
 * @param delay - Time (ms) to delay the enter transition. Defaults to 0.
 * @param exitDuration - Time (ms) for the exit transition (slide-out). Defaults to the `duration` param for symmetry.
 * @param exitEasing - Easing curve for the exit transition (slide-out). Defaults to the `curveAccelerateMid` value.
 * @param exitDelay - Time (ms) to delay the exit transition. Defaults to the `delay` param for symmetry.
 * @param fromX - X translate before entering. Defaults to `'0px'`.
 * @param fromY - Y translate before entering. Defaults to `'0px'`.
 * @param inX - X translate while present. Defaults to `'0px'`.
 * @param inY - Y translate while present. Defaults to `'0px'`.
 * @param toX - X translate after exiting. Defaults to `fromX` when neither `toX` nor `toY` is set; otherwise defaults to `'0px'`.
 * @param toY - Y translate after exiting. Defaults to `fromY` when neither `toX` nor `toY` is set; otherwise defaults to `'0px'`.
 * @param outX - Legacy alias for both X endpoints. Prefer `fromX` (and optionally `toX`).
 * @param outY - Legacy alias for both Y endpoints. Prefer `fromY` (and optionally `toY`).
 * @param animateOpacity - Adds opacity from 0 to 1 on enter and 1 to 0 on exit. Defaults to `true`.
 */
const slidePresenceFn: PresenceMotionFn<SlideParams> = ({
  duration = motionTokens.durationNormal,
  easing = motionTokens.curveDecelerateMid,
  delay = 0,
  exitDuration = duration,
  exitEasing = motionTokens.curveAccelerateMid,
  exitDelay = delay,
  fromX,
  fromY,
  inX = '0px',
  inY = '0px',
  toX,
  toY,
  outX,
  outY,
  animateOpacity = true,
}: SlideParams) => {
  const resolvedFromX = fromX ?? outX ?? '0px';
  const resolvedFromY = fromY ?? outY ?? '0px';
  const hasExplicitTo = toX !== undefined || toY !== undefined;
  const hasLegacyOut = outX !== undefined || outY !== undefined;
  const resolvedToX = hasExplicitTo ? toX ?? '0px' : hasLegacyOut ? outX ?? '0px' : resolvedFromX;
  const resolvedToY = hasExplicitTo ? toY ?? '0px' : hasLegacyOut ? outY ?? '0px' : resolvedFromY;

  const enterAtoms = [
    slide({ duration, easing, delay, from: { x: resolvedFromX, y: resolvedFromY }, to: { x: inX, y: inY } }),
  ];
  const exitAtoms = [
    slide({
      duration: exitDuration,
      easing: exitEasing,
      delay: exitDelay,
      from: { x: inX, y: inY },
      to: { x: resolvedToX, y: resolvedToY },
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

/** A React component that applies slide in/out transitions to its children. */
export const Slide = createPresenceComponent(slidePresenceFn);

export const SlideSnappy = createPresenceComponentVariant(Slide, {
  easing: motionTokens.curveDecelerateMax,
  exitEasing: motionTokens.curveAccelerateMax,
});

export const SlideRelaxed = createPresenceComponentVariant(Slide, {
  duration: motionTokens.durationGentle,
});
