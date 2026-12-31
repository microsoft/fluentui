'use client';

import { useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import * as React from 'react';
import type { AnimationHandle, MotionImperativeRef } from '../types';

export type MotionImperativeState = {
  playState?: 'running' | 'paused';
  playbackRate?: number;
};

export function useMotionImperativeRef(
  imperativeRef: React.Ref<MotionImperativeRef | undefined> | undefined,
  // eslint-disable-next-line @typescript-eslint/no-deprecated
  stateRef?: React.MutableRefObject<MotionImperativeState>,
  isSkipped = false,
  // eslint-disable-next-line @typescript-eslint/no-deprecated
): React.MutableRefObject<AnimationHandle | undefined> {
  const animationRef = React.useRef<AnimationHandle | undefined>(undefined);
  const isSkippedRef = React.useRef(isSkipped);

  // Sync before useImperativeHandle so callback refs and cached API handles
  // both observe the committed render's skip state.
  useIsomorphicLayoutEffect(() => {
    isSkippedRef.current = isSkipped;
  }, [isSkipped]);

  React.useImperativeHandle(imperativeRef, () => ({
    setPlayState: state => {
      if (stateRef) {
        stateRef.current.playState = state;
      }

      if (isSkippedRef.current) {
        return;
      }

      if (state === 'running') {
        if (stateRef?.current.playbackRate !== undefined && animationRef.current) {
          animationRef.current.playbackRate = stateRef.current.playbackRate;
        }
        animationRef.current?.play();
      }

      if (state === 'paused') {
        animationRef.current?.pause();
      }
    },
    setPlaybackRate: rate => {
      if (stateRef) {
        stateRef.current.playbackRate = rate;
      }

      if (isSkippedRef.current) {
        return;
      }

      if (animationRef.current) {
        animationRef.current.playbackRate = rate;
      }
    },
  }));

  return animationRef;
}
