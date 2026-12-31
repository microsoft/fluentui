import { renderHook } from '@testing-library/react-hooks';
import * as React from 'react';

import type { AnimationHandle, MotionImperativeRef } from '../types';
import { useMotionImperativeRef } from './useMotionImperativeRef';

describe('useMotionImperativeRef', () => {
  it('exposes methods to control motions on a passed ref', () => {
    const imperativeRef = React.createRef<MotionImperativeRef>();
    const { result } = renderHook(() => useMotionImperativeRef(imperativeRef));

    expect(result.current).toMatchObject({ current: undefined });
    expect(imperativeRef.current).toMatchObject({
      setPlayState: expect.any(Function),
      setPlaybackRate: expect.any(Function),
    });
  });

  it('exposed methods control a web animation', () => {
    const animationMock = {
      play: jest.fn(),
      pause: jest.fn(),
    } as Partial<AnimationHandle> as AnimationHandle;

    const setPlaybackRate = jest.fn();
    Object.defineProperty(animationMock, 'playbackRate', {
      set: setPlaybackRate,
    });

    const imperativeRef = React.createRef<MotionImperativeRef>();
    const { result } = renderHook(() => useMotionImperativeRef(imperativeRef));

    result.current.current = animationMock;

    imperativeRef.current?.setPlayState('running');
    expect(animationMock.play).toHaveBeenCalled();

    imperativeRef.current?.setPlayState('paused');
    expect(animationMock.pause).toHaveBeenCalled();

    imperativeRef.current?.setPlaybackRate(0.5);
    expect(setPlaybackRate).toHaveBeenCalledWith(0.5);
  });

  it('records requested state in stateRef and suppresses handle mutations while skipped', () => {
    const animationMock = {
      play: jest.fn(),
      pause: jest.fn(),
    } as Partial<AnimationHandle> as AnimationHandle;

    const setPlaybackRate = jest.fn();
    Object.defineProperty(animationMock, 'playbackRate', {
      set: setPlaybackRate,
    });

    const imperativeRef = React.createRef<MotionImperativeRef>();
    const stateRef = { current: {} as { playState?: 'running' | 'paused'; playbackRate?: number } };

    const { result, rerender } = renderHook(
      ({ skipped }: { skipped: boolean }) => useMotionImperativeRef(imperativeRef, stateRef, skipped),
      { initialProps: { skipped: true } },
    );
    result.current.current = animationMock;

    imperativeRef.current?.setPlayState('running');
    imperativeRef.current?.setPlaybackRate(0.5);
    expect(stateRef.current).toEqual({ playState: 'running', playbackRate: 0.5 });
    expect(animationMock.play).not.toHaveBeenCalled();
    expect(setPlaybackRate).not.toHaveBeenCalled();

    rerender({ skipped: false });
    imperativeRef.current?.setPlayState('paused');
    imperativeRef.current?.setPlaybackRate(0.25);
    expect(stateRef.current).toEqual({ playState: 'paused', playbackRate: 0.25 });
    expect(animationMock.pause).toHaveBeenCalledTimes(1);
    expect(setPlaybackRate).toHaveBeenCalledWith(0.25);
  });

  it('applies updated skip state even through a previously cached imperative handle', () => {
    const animationMock = {
      play: jest.fn(),
      pause: jest.fn(),
    } as Partial<AnimationHandle> as AnimationHandle;

    const setPlaybackRate = jest.fn();
    Object.defineProperty(animationMock, 'playbackRate', {
      set: setPlaybackRate,
    });

    const imperativeRef = React.createRef<MotionImperativeRef>();
    const stateRef = { current: {} as { playState?: 'running' | 'paused'; playbackRate?: number } };

    const { result, rerender } = renderHook(
      ({ skipped }: { skipped: boolean }) => useMotionImperativeRef(imperativeRef, stateRef, skipped),
      { initialProps: { skipped: false } },
    );
    result.current.current = animationMock;

    const cachedApi = imperativeRef.current;
    expect(cachedApi).toBeDefined();

    rerender({ skipped: true });
    cachedApi?.setPlayState('running');
    cachedApi?.setPlaybackRate(0.5);
    expect(animationMock.play).not.toHaveBeenCalled();
    expect(setPlaybackRate).not.toHaveBeenCalled();
    expect(stateRef.current).toEqual({ playState: 'running', playbackRate: 0.5 });

    rerender({ skipped: false });
    cachedApi?.setPlayState('running');
    expect(setPlaybackRate).toHaveBeenCalledWith(0.5);
    expect(animationMock.play).toHaveBeenCalledTimes(1);
  });

  it('applies a saved playbackRate before play() when resuming after skip without recreating the handle', () => {
    const callOrder: string[] = [];
    const animationMock = {
      play: jest.fn(() => {
        callOrder.push('play');
      }),
      pause: jest.fn(),
    } as Partial<AnimationHandle> as AnimationHandle;

    const setPlaybackRate = jest.fn((rate: number) => {
      callOrder.push(`rate=${rate}`);
    });
    Object.defineProperty(animationMock, 'playbackRate', {
      set: setPlaybackRate,
    });

    const imperativeRef = React.createRef<MotionImperativeRef>();
    const stateRef = { current: {} as { playState?: 'running' | 'paused'; playbackRate?: number } };

    const { result, rerender } = renderHook(
      ({ skipped }: { skipped: boolean }) => useMotionImperativeRef(imperativeRef, stateRef, skipped),
      { initialProps: { skipped: true } },
    );
    result.current.current = animationMock;

    imperativeRef.current?.setPlaybackRate(0.25);
    expect(callOrder).toEqual([]);

    rerender({ skipped: false });
    imperativeRef.current?.setPlayState('running');
    expect(callOrder).toEqual(['rate=0.25', 'play']);
  });
});
