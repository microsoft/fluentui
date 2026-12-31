'use client';

import * as React from 'react';
import { createMotionComponent, motionTokens } from '@fluentui/react-motion';
import type { MotionComponentProps } from '@fluentui/react-motion';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import type { SkeletonItemMotionParams } from './SkeletonItem.types';

const SKELETON_WAVE_DURATION = 3000;
const SKELETON_PULSE_DURATION = 1000;
const SKELETON_DEFAULT_EASING = 'ease-in-out';

type InternalSkeletonWaveMotionParams = SkeletonItemMotionParams & {
  dir?: 'ltr' | 'rtl';
};

const SkeletonWaveMotionBase = createMotionComponent<InternalSkeletonWaveMotionParams>(
  ({ duration = SKELETON_WAVE_DURATION, easing = SKELETON_DEFAULT_EASING, dir = 'ltr' }) => {
    const startTransform = dir === 'rtl' ? 'translateX(100%)' : 'translateX(-100%)';
    const endTransform = dir === 'rtl' ? 'translateX(-100%)' : 'translateX(100%)';

    return {
      keyframes: [{ transform: startTransform }, { transform: endTransform }],
      duration,
      easing,
      iterations: Infinity,
      reducedMotion: {
        keyframes: [{ transform: startTransform }, { transform: startTransform }],
        duration: 1,
        iterations: 1,
        fill: 'none',
      },
    };
  },
);

const SkeletonPulseMotionBase = createMotionComponent<SkeletonItemMotionParams>(
  ({ duration = SKELETON_PULSE_DURATION, easing = SKELETON_DEFAULT_EASING }) => ({
    // Apply easing per keyframe interval (0%->50% and 50%->100%) to match CSS animation-timing-function,
    // keeping the effect-level easing linear.
    keyframes: [{ opacity: 1, easing }, { opacity: 0.4, easing }, { opacity: 1 }],
    duration,
    easing: motionTokens.curveLinear,
    iterations: Infinity,
    reducedMotion: {
      keyframes: [{ opacity: 1 }, { opacity: 1 }],
      duration: 1,
      iterations: 1,
      fill: 'none',
    },
  }),
);

/**
 * Default wave motion component for `SkeletonItem`.
 * Mirrors sweep direction automatically in RTL and reconfigures via `replayKey` when
 * `dir`, `duration`, or `easing` changes without remounting the host element.
 * @internal
 */
export const SkeletonWaveMotion: React.FC<MotionComponentProps & SkeletonItemMotionParams> = props => {
  const { dir } = useFluent();
  const { duration = SKELETON_WAVE_DURATION, easing = SKELETON_DEFAULT_EASING, replayKey, ...rest } = props;
  const effectiveReplayKey = JSON.stringify([dir, duration, easing, replayKey]);

  return (
    <SkeletonWaveMotionBase {...rest} dir={dir} duration={duration} easing={easing} replayKey={effectiveReplayKey} />
  );
};

/**
 * Default pulse motion component for `SkeletonItem`.
 * Reconfigures via `replayKey` when `duration` or `easing` changes without remounting the host element.
 * @internal
 */
export const SkeletonPulseMotion: React.FC<MotionComponentProps & SkeletonItemMotionParams> = props => {
  const { duration = SKELETON_PULSE_DURATION, easing = SKELETON_DEFAULT_EASING, replayKey, ...rest } = props;
  const effectiveReplayKey = JSON.stringify([duration, easing, replayKey]);

  return <SkeletonPulseMotionBase {...rest} duration={duration} easing={easing} replayKey={effectiveReplayKey} />;
};
