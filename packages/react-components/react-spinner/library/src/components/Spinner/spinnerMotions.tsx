'use client';

import * as React from 'react';
import { createMotionComponent, motionTokens } from '@fluentui/react-motion';
import type { AtomMotion, MotionComponentProps } from '@fluentui/react-motion';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import type { SpinnerMotionParams } from './Spinner.types';
import { spinnerClassNames } from './useSpinnerStyles.styles';

// The spinner uses a 105deg arc mask on `spinnerTail` with two 135deg arc segments
// (`[data-fui-spinner-arc="lead"]` and `[data-fui-spinner-arc="trail"]`) that rotate
// out from behind the mask to create a pulsing arc (30deg min -> 255deg max),
// while the outer `spinner` element rotates continuously 360deg.

const SPINNER_DURATION = 1500;
const TAIL_ARC_EASING = motionTokens.curveEasyEase;

const STATIC_REDUCED_MOTION = {
  keyframes: [{ rotate: '0deg' }, { rotate: '0deg' }],
  duration: 1,
  iterations: 1,
};

type InternalSpinnerMotionParams = SpinnerMotionParams & {
  dir?: 'ltr' | 'rtl';
};

function findDirectChildByClass(element: Element, className: string): Element | undefined {
  for (let i = 0; i < element.children.length; i++) {
    const child = element.children[i];
    if (child.classList.contains(className)) {
      return child;
    }
  }
  return undefined;
}

function findDirectArcChild(element: Element, arc: 'lead' | 'trail'): Element | undefined {
  for (let i = 0; i < element.children.length; i++) {
    const child = element.children[i];
    if (child.getAttribute('data-fui-spinner-arc') === arc) {
      return child;
    }
  }
  return undefined;
}

const SpinnerMotionBase = createMotionComponent<InternalSpinnerMotionParams>(
  ({ element, duration = SPINNER_DURATION, easing = TAIL_ARC_EASING, dir = 'ltr' }) => {
    const sign = dir === 'rtl' ? -1 : 1;
    const deg = (value: number) => `${value * sign}deg`;

    const atoms: AtomMotion[] = [
      {
        keyframes: [{ rotate: deg(0) }, { rotate: deg(360) }],
        duration,
        easing: motionTokens.curveLinear,
        iterations: Infinity,
        reducedMotion: {
          duration: Math.round(duration * 1.2),
        },
      },
    ];

    const tailElement = findDirectChildByClass(element, spinnerClassNames.spinnerTail);
    if (tailElement) {
      // Apply easing per keyframe interval (0%->50% and 50%->100%) to match CSS animation-timing-function,
      // keeping the effect-level easing linear.
      atoms.push({
        target: tailElement,
        keyframes: [{ rotate: deg(-135), easing }, { rotate: deg(0), easing }, { rotate: deg(225) }],
        duration,
        easing: motionTokens.curveLinear,
        iterations: Infinity,
        reducedMotion: STATIC_REDUCED_MOTION,
      });

      const leadArcElement = findDirectArcChild(tailElement, 'lead');
      if (leadArcElement) {
        atoms.push({
          target: leadArcElement,
          keyframes: [{ rotate: deg(0), easing }, { rotate: deg(105), easing }, { rotate: deg(0) }],
          duration,
          easing: motionTokens.curveLinear,
          iterations: Infinity,
          reducedMotion: STATIC_REDUCED_MOTION,
        });
      }

      const trailArcElement = findDirectArcChild(tailElement, 'trail');
      if (trailArcElement) {
        atoms.push({
          target: trailArcElement,
          keyframes: [{ rotate: deg(0), easing }, { rotate: deg(225), easing }, { rotate: deg(0) }],
          duration,
          easing: motionTokens.curveLinear,
          iterations: Infinity,
          reducedMotion: STATIC_REDUCED_MOTION,
        });
      }
    }

    return atoms;
  },
);

/**
 * Unified motion component for Spinner, animating the outer spinner ring,
 * the `spinnerTail` container, and its two pulsing arc segments under a single handle.
 * @internal
 */
export const SpinnerMotion: React.FC<MotionComponentProps & SpinnerMotionParams> = props => {
  const { dir } = useFluent();
  const { duration, easing } = props;

  return <SpinnerMotionBase key={`${dir}-${duration ?? ''}-${easing ?? ''}`} dir={dir} {...props} />;
};
