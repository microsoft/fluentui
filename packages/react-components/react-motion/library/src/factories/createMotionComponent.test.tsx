import { Provider_unstable } from '@fluentui/react-shared-contexts';
import { render, act } from '@testing-library/react';
import * as React from 'react';

import type { AtomMotion, MotionImperativeRef } from '../types';
import { createMotionComponent } from './createMotionComponent';
import { MotionBehaviourProvider } from '../contexts/MotionBehaviourContext';

const motion: AtomMotion = {
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
  duration: 500,
};

function createElementMock() {
  const finishMock = jest.fn();
  const cancelMock = jest.fn();
  const playMock = jest.fn();
  const animateMock = jest.fn().mockImplementation(() => ({
    cancel: cancelMock,
    play: playMock,
    persist: jest.fn(),
    finish: finishMock,
    set onfinish(fn: () => void) {
      fn();
    },
  }));
  const ElementMock = React.forwardRef<{ animate: () => void }, { onRender?: () => void }>((props, ref) => {
    React.useImperativeHandle(ref, () => ({
      animate: animateMock,
    }));

    props.onRender?.();

    return <div>ElementMock</div>;
  });

  return {
    animateMock,
    cancelMock,
    playMock,
    ElementMock,
    finishMock,
  };
}

describe('createMotionComponent', () => {
  let hasAnimation: boolean;
  beforeEach(() => {
    if (!global.Animation) {
      hasAnimation = false;
      global.Animation = {
        // @ts-expect-error mock
        prototype: {
          persist: jest.fn(),
        },
      };
    } else {
      hasAnimation = true;
    }
  });

  afterEach(() => {
    if (!hasAnimation) {
      // @ts-expect-error mock
      delete global.Animation;
    }
  });
  it('creates a motion and plays it', () => {
    const TestAtom = createMotionComponent(motion);
    const { animateMock, ElementMock } = createElementMock();

    render(
      <TestAtom>
        <ElementMock />
      </TestAtom>,
    );

    expect(animateMock).toHaveBeenCalledWith(motion.keyframes, {
      duration: motion.duration,
      fill: 'forwards',
    });
  });

  it('creates a motion and plays it (without .persist())', () => {
    // @ts-expect-error mock
    delete global.Animation.prototype.persist;
    const TestAtom = createMotionComponent(motion);
    const { animateMock, ElementMock } = createElementMock();

    render(
      <TestAtom>
        <ElementMock />
      </TestAtom>,
    );

    expect(animateMock).toHaveBeenCalledWith(motion.keyframes, {
      duration: 500,
      fill: 'forwards',
    });
  });

  it('supports functions as motion definitions', () => {
    const fnMotion = jest.fn().mockImplementation(() => motion);
    const TestAtom = createMotionComponent(fnMotion);

    const { animateMock, ElementMock } = createElementMock();

    render(
      <TestAtom>
        <ElementMock />
      </TestAtom>,
    );

    expect(fnMotion).toHaveBeenCalledTimes(1);
    expect(fnMotion).toHaveBeenCalledWith({ element: { animate: animateMock } /* mock of html element */ });

    expect(animateMock).toHaveBeenCalledTimes(1);
  });

  it('calls onMotionStart and onMotionFinish', async () => {
    const fnMotion = jest.fn().mockImplementation(() => motion);
    const TestAtom = createMotionComponent(fnMotion);
    const onMotionStart = jest.fn();
    const onMotionFinish = jest.fn();

    const { ElementMock } = createElementMock();

    render(
      <TestAtom onMotionFinish={onMotionFinish} onMotionStart={onMotionStart}>
        <ElementMock />
      </TestAtom>,
    );

    await act(async () => {
      await new Promise<void>(process.nextTick);
    });

    expect(onMotionStart).toHaveBeenCalledTimes(1);
    expect(onMotionFinish).toHaveBeenCalledTimes(1);
  });

  it('replays animation when replayKey changes', () => {
    const TestAtom = createMotionComponent(motion);
    const { animateMock, cancelMock, playMock, ElementMock } = createElementMock();

    const { rerender } = render(
      <TestAtom replayKey="a">
        <ElementMock />
      </TestAtom>,
    );

    // element.animate() is called once on initial mount
    expect(animateMock).toHaveBeenCalledTimes(1);

    // Same replayKey — no replay
    rerender(
      <TestAtom replayKey="a">
        <ElementMock />
      </TestAtom>,
    );
    expect(animateMock).toHaveBeenCalledTimes(1);
    expect(cancelMock).not.toHaveBeenCalled();
    expect(playMock).not.toHaveBeenCalled();

    // Changed replayKey — cancels the previous animation and creates a fresh handle on the same DOM element
    rerender(
      <TestAtom replayKey="b">
        <ElementMock />
      </TestAtom>,
    );
    expect(animateMock).toHaveBeenCalledTimes(2);
    expect(cancelMock).toHaveBeenCalledTimes(1);
    expect(playMock).not.toHaveBeenCalled();
  });

  it('does not remount the child element when replayKey changes', () => {
    const TestAtom = createMotionComponent(motion);
    const { ElementMock } = createElementMock();
    let mountCount = 0;

    const TrackedChild = React.forwardRef<{ animate: () => void }, Record<string, never>>((_, ref) => {
      React.useEffect(() => {
        mountCount++;
      }, []);
      return <ElementMock ref={ref} />;
    });

    const { rerender } = render(
      <TestAtom replayKey="a">
        <TrackedChild />
      </TestAtom>,
    );

    expect(mountCount).toBe(1);

    rerender(
      <TestAtom replayKey="b">
        <TrackedChild />
      </TestAtom>,
    );

    expect(mountCount).toBe(1); // child was not remounted
  });

  it('fires onMotionStart and onMotionFinish again when replayKey changes', async () => {
    const TestAtom = createMotionComponent(motion);
    const onMotionStart = jest.fn();
    const onMotionFinish = jest.fn();
    const { ElementMock } = createElementMock();

    const { rerender } = render(
      <TestAtom replayKey="a" onMotionStart={onMotionStart} onMotionFinish={onMotionFinish}>
        <ElementMock />
      </TestAtom>,
    );

    await act(async () => {
      await new Promise<void>(process.nextTick);
    });

    expect(onMotionStart).toHaveBeenCalledTimes(1);
    expect(onMotionFinish).toHaveBeenCalledTimes(1);

    rerender(
      <TestAtom replayKey="b" onMotionStart={onMotionStart} onMotionFinish={onMotionFinish}>
        <ElementMock />
      </TestAtom>,
    );

    await act(async () => {
      await new Promise<void>(process.nextTick);
    });

    // onMotionStart and onMotionFinish fire again for the replayed animation
    expect(onMotionStart).toHaveBeenCalledTimes(2);
    expect(onMotionFinish).toHaveBeenCalledTimes(2);
  });

  it('finishes motion when wrapped in motion context with skip behaviour', async () => {
    const TestAtom = createMotionComponent(motion);
    const onMotionStart = jest.fn();
    const onMotionFinish = jest.fn();

    const { finishMock, ElementMock } = createElementMock();

    render(
      <TestAtom onMotionFinish={onMotionFinish} onMotionStart={onMotionStart}>
        <ElementMock />
      </TestAtom>,
      { wrapper: ({ children }) => <MotionBehaviourProvider value="skip">{children}</MotionBehaviourProvider> },
    );

    await act(async () => {
      await new Promise<void>(process.nextTick);
    });

    expect(onMotionStart).toHaveBeenCalledTimes(1);
    expect(onMotionFinish).toHaveBeenCalledTimes(1);
    expect(finishMock).toHaveBeenCalledTimes(1);
  });

  it('calls finish on replay when wrapped in motion context with skip behaviour', async () => {
    const TestAtom = createMotionComponent(motion);
    const { finishMock, ElementMock } = createElementMock();

    const { rerender } = render(
      <TestAtom replayKey="a">
        <ElementMock />
      </TestAtom>,
      { wrapper: ({ children }) => <MotionBehaviourProvider value="skip">{children}</MotionBehaviourProvider> },
    );

    await act(async () => {
      await new Promise<void>(process.nextTick);
    });

    expect(finishMock).toHaveBeenCalledTimes(1);

    rerender(
      <TestAtom replayKey="b">
        <ElementMock />
      </TestAtom>,
    );

    await act(async () => {
      await new Promise<void>(process.nextTick);
    });

    expect(finishMock).toHaveBeenCalledTimes(2);
  });

  it('does not replay on initial mount in StrictMode when replayKey is set', () => {
    const TestAtom = createMotionComponent(motion);
    const { animateMock, playMock, ElementMock } = createElementMock();

    render(
      <React.StrictMode>
        <TestAtom replayKey="a">
          <ElementMock />
        </TestAtom>
      </React.StrictMode>,
    );

    // React 18+ StrictMode invokes mount/cleanup/remount cycles in development; cleanup can call cancel().
    // React 17 StrictMode does not double-invoke effects, so cancel() may not be called at all.
    // play() is the reliable cross-version replay signal and must stay untouched on initial mount.
    expect(animateMock).toHaveBeenCalled();
    expect(playMock).not.toHaveBeenCalled();
  });

  it('safely skips infinite motions inside MotionBehaviourProvider value="skip" without throwing', async () => {
    const LoopingAtom = createMotionComponent({
      keyframes: [{ rotate: '0deg' }, { rotate: '360deg' }],
      duration: 1500,
      iterations: Infinity,
    });

    const onMotionStart = jest.fn();
    const onMotionFinish = jest.fn();
    const onMotionCancel = jest.fn();

    const animation = {
      persist: jest.fn(),
      play: jest.fn(),
      pause: jest.fn(),
      finish: jest.fn(() => {
        throw new Error('InvalidStateError: cannot finish infinite animation');
      }),
      cancel: jest.fn(() => {
        animation.oncancel?.();
      }),
      onfinish: null as null | (() => void),
      oncancel: null as null | (() => void),
    };
    const animateMock = jest.fn().mockReturnValue(animation);
    const ElementMock = React.forwardRef<{ animate: typeof animateMock }>((_props, ref) => {
      React.useImperativeHandle(ref, () => ({ animate: animateMock }));
      return <div>LoopingElement</div>;
    });

    render(
      <LoopingAtom onMotionStart={onMotionStart} onMotionFinish={onMotionFinish} onMotionCancel={onMotionCancel}>
        <ElementMock />
      </LoopingAtom>,
      { wrapper: ({ children }) => <MotionBehaviourProvider value="skip">{children}</MotionBehaviourProvider> },
    );

    await act(async () => {
      await new Promise<void>(process.nextTick);
    });

    expect(animation.finish).not.toHaveBeenCalled();
    expect(animation.cancel).toHaveBeenCalledTimes(1);
    expect(onMotionStart).toHaveBeenCalledTimes(1);
    expect(onMotionFinish).toHaveBeenCalledTimes(1);
    expect(onMotionCancel).not.toHaveBeenCalled();
  });

  it('reconfigures looping motions when prefers-reduced-motion changes dynamically and preserves imperative state', async () => {
    let mediaChangeListener: ((event: MediaQueryListEvent) => void) | undefined;
    const targetDocument = {
      defaultView: {
        matchMedia: () =>
          ({
            matches: false,
            addEventListener: (_type: string, cb: (event: MediaQueryListEvent) => void) => {
              mediaChangeListener = cb;
            },
            removeEventListener: jest.fn(),
          } as unknown as MediaQueryList),
      },
    } as unknown as Document;

    const LoopingAtom = createMotionComponent({
      keyframes: [{ rotate: '0deg' }, { rotate: '360deg' }],
      duration: 1500,
      iterations: Infinity,
      reducedMotion: {
        duration: 1800,
        iterations: Infinity,
      },
    });

    const createdAnimations: Array<{
      persist: jest.Mock;
      cancel: jest.Mock;
      pause: jest.Mock;
      play: jest.Mock;
      playbackRate: number;
      onfinish: null | (() => void);
      oncancel: null | (() => void);
    }> = [];
    const animateMock = jest.fn().mockImplementation(() => {
      const anim = {
        persist: jest.fn(),
        cancel: jest.fn(() => {
          anim.oncancel?.();
        }),
        pause: jest.fn(),
        play: jest.fn(),
        playbackRate: 1,
        onfinish: null as null | (() => void),
        oncancel: null as null | (() => void),
      };
      createdAnimations.push(anim);
      return anim;
    });
    const ElementMock = React.forwardRef<{ animate: typeof animateMock }>((_props, ref) => {
      React.useImperativeHandle(ref, () => ({ animate: animateMock }));
      return <div>LoopingElement</div>;
    });

    const imperativeRef = React.createRef<MotionImperativeRef>();
    const onMotionCancel = jest.fn();

    render(
      <Provider_unstable value={{ targetDocument, dir: 'ltr' }}>
        <LoopingAtom imperativeRef={imperativeRef} onMotionCancel={onMotionCancel}>
          <ElementMock />
        </LoopingAtom>
      </Provider_unstable>,
    );

    expect(animateMock).toHaveBeenCalledTimes(1);
    expect(animateMock).toHaveBeenLastCalledWith(
      [{ rotate: '0deg' }, { rotate: '360deg' }],
      expect.objectContaining({ duration: 1500, iterations: Infinity }),
    );

    imperativeRef.current?.setPlaybackRate(0.5);
    imperativeRef.current?.setPlayState('paused');
    expect(createdAnimations[0].playbackRate).toBe(0.5);
    expect(createdAnimations[0].pause).toHaveBeenCalledTimes(1);

    act(() => {
      mediaChangeListener?.({ matches: true } as MediaQueryListEvent);
    });

    await act(async () => {
      await new Promise<void>(process.nextTick);
    });

    expect(createdAnimations[0].cancel).toHaveBeenCalledTimes(1);
    expect(animateMock).toHaveBeenCalledTimes(2);
    expect(animateMock).toHaveBeenLastCalledWith(
      [{ rotate: '0deg' }, { rotate: '360deg' }],
      expect.objectContaining({ duration: 1800, iterations: Infinity }),
    );
    expect(createdAnimations[1].playbackRate).toBe(0.5);
    expect(createdAnimations[1].pause).toHaveBeenCalledTimes(1);
    expect(onMotionCancel).not.toHaveBeenCalled();

    act(() => {
      mediaChangeListener?.({ matches: false } as MediaQueryListEvent);
    });

    expect(animateMock).toHaveBeenCalledTimes(3);
    expect(animateMock).toHaveBeenLastCalledWith(
      [{ rotate: '0deg' }, { rotate: '360deg' }],
      expect.objectContaining({ duration: 1500, iterations: Infinity }),
    );
  });

  it('does not restart finite motions when prefers-reduced-motion changes after mount', () => {
    let mediaChangeListener: ((event: MediaQueryListEvent) => void) | undefined;
    const targetDocument = {
      defaultView: {
        matchMedia: () =>
          ({
            matches: false,
            addEventListener: (_type: string, cb: (event: MediaQueryListEvent) => void) => {
              mediaChangeListener = cb;
            },
            removeEventListener: jest.fn(),
          } as unknown as MediaQueryList),
      },
    } as unknown as Document;

    const FiniteAtom = createMotionComponent(motion);
    const { animateMock, ElementMock } = createElementMock();

    render(
      <Provider_unstable value={{ targetDocument, dir: 'ltr' }}>
        <FiniteAtom>
          <ElementMock />
        </FiniteAtom>
      </Provider_unstable>,
    );

    expect(animateMock).toHaveBeenCalledTimes(1);

    act(() => {
      mediaChangeListener?.({ matches: true } as MediaQueryListEvent);
    });

    expect(animateMock).toHaveBeenCalledTimes(1);
  });

  it('does not let queued native cancellation from an earlier cycle cancel a replayed infinite or mixed motion', async () => {
    const MixedAtom = createMotionComponent([
      { keyframes: [{ opacity: 0 }, { opacity: 1 }], duration: 200 },
      { keyframes: [{ rotate: '0deg' }, { rotate: '360deg' }], duration: 1500, iterations: Infinity },
    ]);

    const queuedCallbacks: Array<() => void> = [];
    const createdAnimations: Array<{
      persist: jest.Mock;
      cancel: jest.Mock;
      finish: jest.Mock;
      pause: jest.Mock;
      play: jest.Mock;
      playbackRate: number;
      onfinish: null | (() => void);
      oncancel: null | (() => void);
    }> = [];

    const animateMock = jest.fn().mockImplementation(() => {
      const anim = {
        persist: jest.fn(),
        playbackRate: 1,
        pause: jest.fn(),
        play: jest.fn(),
        finish: jest.fn(() => {
          queuedCallbacks.push(() => anim.onfinish?.());
        }),
        cancel: jest.fn(() => {
          // Mirror real WAAPI: cancel() queues the cancel event asynchronously
          queuedCallbacks.push(() => anim.oncancel?.());
        }),
        onfinish: null as null | (() => void),
        oncancel: null as null | (() => void),
      };
      createdAnimations.push(anim);
      return anim;
    });
    const ElementMock = React.forwardRef<{ animate: typeof animateMock }>((_props, ref) => {
      React.useImperativeHandle(ref, () => ({ animate: animateMock }));
      return <div>MixedElement</div>;
    });

    const onMotionStart = jest.fn();
    const onMotionFinish = jest.fn();
    const onMotionCancel = jest.fn();

    const { rerender, unmount } = render(
      <MixedAtom
        replayKey="a"
        onMotionStart={onMotionStart}
        onMotionFinish={onMotionFinish}
        onMotionCancel={onMotionCancel}
      >
        <ElementMock />
      </MixedAtom>,
    );

    expect(createdAnimations).toHaveLength(2);
    expect(onMotionStart).toHaveBeenCalledTimes(1);

    // Replay while cycle 1 is still active
    rerender(
      <MixedAtom
        replayKey="b"
        onMotionStart={onMotionStart}
        onMotionFinish={onMotionFinish}
        onMotionCancel={onMotionCancel}
      >
        <ElementMock />
      </MixedAtom>,
    );

    expect(createdAnimations).toHaveLength(4);
    expect(onMotionStart).toHaveBeenCalledTimes(2);

    // Flush queued cancel events from cycle 1
    await act(async () => {
      while (queuedCallbacks.length > 0) {
        queuedCallbacks.shift()?.();
      }
      await new Promise<void>(process.nextTick);
    });

    // Queued cancellations from cycle 1 must not leak into cycle 2
    expect(onMotionCancel).not.toHaveBeenCalled();

    // Unmounting while cycle 2 is active still delivers cancellation
    unmount();
    await act(async () => {
      while (queuedCallbacks.length > 0) {
        queuedCallbacks.shift()?.();
      }
      await new Promise<void>(process.nextTick);
    });

    expect(onMotionCancel).toHaveBeenCalledTimes(1);
  });

  it('handles default -> skip -> default transitions and imperative precedence cleanly for looping and finite motions', async () => {
    const LoopingAtom = createMotionComponent({
      keyframes: [{ rotate: '0deg' }, { rotate: '360deg' }],
      duration: 1500,
      iterations: Infinity,
    });
    const FiniteAtom = createMotionComponent({
      keyframes: [{ opacity: 0 }, { opacity: 1 }],
      duration: 300,
    });

    const createAsyncMock = () => {
      const created: Array<{
        persist: jest.Mock;
        cancel: jest.Mock;
        finish: jest.Mock;
        pause: jest.Mock;
        play: jest.Mock;
        playbackRate: number;
        onfinish: null | (() => void);
        oncancel: null | (() => void);
      }> = [];
      const animateMock = jest.fn().mockImplementation(() => {
        const anim = {
          persist: jest.fn(),
          playbackRate: 1,
          pause: jest.fn(),
          play: jest.fn(),
          finish: jest.fn(() => {
            queueMicrotask(() => anim.onfinish?.());
          }),
          cancel: jest.fn(() => {
            queueMicrotask(() => anim.oncancel?.());
          }),
          onfinish: null as null | (() => void),
          oncancel: null as null | (() => void),
        };
        created.push(anim);
        return anim;
      });
      const ElementMock = React.forwardRef<{ animate: typeof animateMock }>((_props, ref) => {
        React.useImperativeHandle(ref, () => ({ animate: animateMock }));
        return <div>AsyncElement</div>;
      });
      return { created, animateMock, ElementMock };
    };

    const loopMock = createAsyncMock();
    const finiteMock = createAsyncMock();
    const loopRef = React.createRef<MotionImperativeRef>();
    const loopFinish = jest.fn();
    const loopCancel = jest.fn();

    const { rerender } = render(
      <MotionBehaviourProvider value="default">
        <LoopingAtom imperativeRef={loopRef} onMotionFinish={loopFinish} onMotionCancel={loopCancel}>
          <loopMock.ElementMock />
        </LoopingAtom>
        <FiniteAtom>
          <finiteMock.ElementMock />
        </FiniteAtom>
      </MotionBehaviourProvider>,
    );

    expect(loopMock.created).toHaveLength(1);
    expect(finiteMock.created).toHaveLength(1);

    // Transition default -> skip: running loop is skipped without recreating, finite animation finishes
    rerender(
      <MotionBehaviourProvider value="skip">
        <LoopingAtom imperativeRef={loopRef} onMotionFinish={loopFinish} onMotionCancel={loopCancel}>
          <loopMock.ElementMock />
        </LoopingAtom>
        <FiniteAtom>
          <finiteMock.ElementMock />
        </FiniteAtom>
      </MotionBehaviourProvider>,
    );

    await act(async () => {
      await new Promise<void>(process.nextTick);
    });

    expect(loopMock.created).toHaveLength(1);
    expect(loopMock.created[0].cancel).toHaveBeenCalledTimes(1);
    expect(loopFinish).toHaveBeenCalledTimes(1);
    expect(loopCancel).not.toHaveBeenCalled();
    expect(finiteMock.created[0].finish).toHaveBeenCalledTimes(1);

    // Imperative play/pause/rate during skip must not restart the skipped handle,
    // but must save requested rate/playState for when skip ends
    loopRef.current?.setPlayState('running');
    loopRef.current?.setPlaybackRate(0.5);
    expect(loopMock.created[0].play).not.toHaveBeenCalled();
    expect(loopMock.created[0].playbackRate).toBe(1);

    // Transition skip -> default: looping motion resumes with saved rate; completed finite motion does NOT restart
    rerender(
      <MotionBehaviourProvider value="default">
        <LoopingAtom imperativeRef={loopRef} onMotionFinish={loopFinish} onMotionCancel={loopCancel}>
          <loopMock.ElementMock />
        </LoopingAtom>
        <FiniteAtom>
          <finiteMock.ElementMock />
        </FiniteAtom>
      </MotionBehaviourProvider>,
    );

    expect(loopMock.created).toHaveLength(2);
    expect(loopMock.created[1].playbackRate).toBe(0.5);
    expect(loopMock.created[1].pause).not.toHaveBeenCalled();
    expect(finiteMock.created).toHaveLength(1);
  });

  it('preserves paused imperative state across replayKey and subsequent prefers-reduced-motion restarts, and deduplicates simultaneous updates', async () => {
    let mediaChangeListener: ((event: MediaQueryListEvent) => void) | undefined;
    const targetDocument = {
      defaultView: {
        matchMedia: () =>
          ({
            matches: false,
            addEventListener: (_type: string, cb: (event: MediaQueryListEvent) => void) => {
              mediaChangeListener = cb;
            },
            removeEventListener: jest.fn(),
          } as unknown as MediaQueryList),
      },
    } as unknown as Document;

    const LoopingAtom = createMotionComponent({
      keyframes: [{ rotate: '0deg' }, { rotate: '360deg' }],
      duration: 1500,
      iterations: Infinity,
      reducedMotion: {
        duration: 1800,
        iterations: Infinity,
      },
    });

    const created: Array<{
      persist: jest.Mock;
      cancel: jest.Mock;
      pause: jest.Mock;
      play: jest.Mock;
      playbackRate: number;
      onfinish: null | (() => void);
      oncancel: null | (() => void);
    }> = [];
    const animateMock = jest.fn().mockImplementation(() => {
      const anim = {
        persist: jest.fn(),
        playbackRate: 1,
        pause: jest.fn(),
        play: jest.fn(),
        cancel: jest.fn(() => {
          queueMicrotask(() => anim.oncancel?.());
        }),
        onfinish: null as null | (() => void),
        oncancel: null as null | (() => void),
      };
      created.push(anim);
      return anim;
    });
    const ElementMock = React.forwardRef<{ animate: typeof animateMock }>((_props, ref) => {
      React.useImperativeHandle(ref, () => ({ animate: animateMock }));
      return <div>PausedLoop</div>;
    });

    const imperativeRef = React.createRef<MotionImperativeRef>();
    const onMotionStart = jest.fn();
    const onMotionCancel = jest.fn();

    const { rerender } = render(
      <Provider_unstable value={{ targetDocument, dir: 'ltr' }}>
        <LoopingAtom
          imperativeRef={imperativeRef}
          replayKey="a"
          onMotionStart={onMotionStart}
          onMotionCancel={onMotionCancel}
        >
          <ElementMock />
        </LoopingAtom>
      </Provider_unstable>,
    );

    imperativeRef.current?.setPlayState('paused');
    expect(created[0].pause).toHaveBeenCalledTimes(1);

    // Replay while paused: restarts at time 0 and remains paused
    rerender(
      <Provider_unstable value={{ targetDocument, dir: 'ltr' }}>
        <LoopingAtom
          imperativeRef={imperativeRef}
          replayKey="b"
          onMotionStart={onMotionStart}
          onMotionCancel={onMotionCancel}
        >
          <ElementMock />
        </LoopingAtom>
      </Provider_unstable>,
    );

    expect(created).toHaveLength(2);
    expect(created[1].pause).toHaveBeenCalledTimes(1);

    // Simultaneous preference change + replayKey change in one commit produces a single restart, still paused
    act(() => {
      mediaChangeListener?.({ matches: true } as MediaQueryListEvent);
      rerender(
        <Provider_unstable value={{ targetDocument, dir: 'ltr' }}>
          <LoopingAtom
            imperativeRef={imperativeRef}
            replayKey="c"
            onMotionStart={onMotionStart}
            onMotionCancel={onMotionCancel}
          >
            <ElementMock />
          </LoopingAtom>
        </Provider_unstable>,
      );
    });

    await act(async () => {
      await new Promise<void>(process.nextTick);
    });

    expect(created).toHaveLength(3);
    expect(onMotionStart).toHaveBeenCalledTimes(3);
    expect(created[2].pause).toHaveBeenCalledTimes(1);
    expect(onMotionCancel).not.toHaveBeenCalled();
  });

  it('does not recreate animations when prefers-reduced-motion changes while skip is active', async () => {
    let mediaChangeListener: ((event: MediaQueryListEvent) => void) | undefined;
    const targetDocument = {
      defaultView: {
        matchMedia: () =>
          ({
            matches: false,
            addEventListener: (_type: string, cb: (event: MediaQueryListEvent) => void) => {
              mediaChangeListener = cb;
            },
            removeEventListener: jest.fn(),
          } as unknown as MediaQueryList),
      },
    } as unknown as Document;

    const LoopingAtom = createMotionComponent({
      keyframes: [{ rotate: '0deg' }, { rotate: '360deg' }],
      duration: 1500,
      iterations: Infinity,
      reducedMotion: { duration: 1, iterations: 1 },
    });

    const animateMock = jest.fn().mockImplementation(() => {
      const anim = {
        persist: jest.fn(),
        finish: jest.fn(() => queueMicrotask(() => anim.onfinish?.())),
        cancel: jest.fn(() => queueMicrotask(() => anim.oncancel?.())),
        onfinish: null as null | (() => void),
        oncancel: null as null | (() => void),
      };
      return anim;
    });
    const ElementMock = React.forwardRef<{ animate: typeof animateMock }>((_props, ref) => {
      React.useImperativeHandle(ref, () => ({ animate: animateMock }));
      return <div>SkippedLoop</div>;
    });

    const onMotionStart = jest.fn();
    const onMotionFinish = jest.fn();

    render(
      <Provider_unstable value={{ targetDocument, dir: 'ltr' }}>
        <MotionBehaviourProvider value="skip">
          <LoopingAtom onMotionStart={onMotionStart} onMotionFinish={onMotionFinish}>
            <ElementMock />
          </LoopingAtom>
        </MotionBehaviourProvider>
      </Provider_unstable>,
    );

    await act(async () => {
      await new Promise<void>(process.nextTick);
    });

    expect(animateMock).toHaveBeenCalledTimes(1);
    expect(onMotionStart).toHaveBeenCalledTimes(1);
    expect(onMotionFinish).toHaveBeenCalledTimes(1);

    act(() => {
      mediaChangeListener?.({ matches: true } as MediaQueryListEvent);
    });

    await act(async () => {
      await new Promise<void>(process.nextTick);
    });

    expect(animateMock).toHaveBeenCalledTimes(1);
    expect(onMotionStart).toHaveBeenCalledTimes(1);
    expect(onMotionFinish).toHaveBeenCalledTimes(1);
  });

  it('reconfigures both regular-only Infinity and reduced-only Infinity motions when toggling prefers-reduced-motion both ways', () => {
    const mediaChangeListeners: Array<(event: MediaQueryListEvent) => void> = [];
    const targetDocument = {
      defaultView: {
        matchMedia: () =>
          ({
            matches: true,
            addEventListener: (_type: string, cb: (event: MediaQueryListEvent) => void) => {
              mediaChangeListeners.push(cb);
            },
            removeEventListener: jest.fn(),
          } as unknown as MediaQueryList),
      },
    } as unknown as Document;

    const RegularInfiniteAtom = createMotionComponent({
      keyframes: [{ opacity: 0.4 }, { opacity: 1 }],
      duration: 1000,
      iterations: Infinity,
      reducedMotion: { duration: 1, iterations: 1 },
    });
    const ReducedInfiniteAtom = createMotionComponent({
      keyframes: [{ opacity: 0 }, { opacity: 1 }],
      duration: 300,
      iterations: 1,
      reducedMotion: { duration: 2000, iterations: Infinity },
    });

    const regularAnimate = jest.fn().mockImplementation(() => ({ persist: jest.fn(), cancel: jest.fn() }));
    const reducedAnimate = jest.fn().mockImplementation(() => ({ persist: jest.fn(), cancel: jest.fn() }));

    const RegularEl = React.forwardRef<{ animate: typeof regularAnimate }>((_p, ref) => {
      React.useImperativeHandle(ref, () => ({ animate: regularAnimate }));
      return <div />;
    });
    const ReducedEl = React.forwardRef<{ animate: typeof reducedAnimate }>((_p, ref) => {
      React.useImperativeHandle(ref, () => ({ animate: reducedAnimate }));
      return <div />;
    });

    // Mount with prefers-reduced-motion: true
    render(
      <Provider_unstable value={{ targetDocument, dir: 'ltr' }}>
        <RegularInfiniteAtom>
          <RegularEl />
        </RegularInfiniteAtom>
        <ReducedInfiniteAtom>
          <ReducedEl />
        </ReducedInfiniteAtom>
      </Provider_unstable>,
    );

    expect(regularAnimate).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ duration: 1, iterations: 1 }),
    );
    expect(reducedAnimate).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ duration: 2000, iterations: Infinity }),
    );

    // Toggle reduced motion off
    act(() => {
      mediaChangeListeners.forEach(cb => cb({ matches: false } as MediaQueryListEvent));
    });

    expect(regularAnimate).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ duration: 1000, iterations: Infinity }),
    );
    expect(reducedAnimate).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ duration: 300, iterations: 1 }),
    );

    // Toggle reduced motion back on
    act(() => {
      mediaChangeListeners.forEach(cb => cb({ matches: true } as MediaQueryListEvent));
    });

    expect(regularAnimate).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ duration: 1, iterations: 1 }),
    );
    expect(reducedAnimate).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ duration: 2000, iterations: Infinity }),
    );
  });

  it('safely handles skipped infinite motion in StrictMode', async () => {
    const LoopingAtom = createMotionComponent({
      keyframes: [{ rotate: '0deg' }, { rotate: '360deg' }],
      duration: 1500,
      iterations: Infinity,
    });

    const onMotionFinish = jest.fn();
    const onMotionCancel = jest.fn();
    const animateMock = jest.fn().mockImplementation(() => {
      const anim = {
        persist: jest.fn(),
        finish: jest.fn(() => {
          throw new Error('InvalidStateError');
        }),
        cancel: jest.fn(() => {
          queueMicrotask(() => anim.oncancel?.());
        }),
        onfinish: null as null | (() => void),
        oncancel: null as null | (() => void),
      };
      return anim;
    });
    const ElementMock = React.forwardRef<{ animate: typeof animateMock }>((_props, ref) => {
      React.useImperativeHandle(ref, () => ({ animate: animateMock }));
      return <div>StrictLoop</div>;
    });

    render(
      <React.StrictMode>
        <MotionBehaviourProvider value="skip">
          <LoopingAtom onMotionFinish={onMotionFinish} onMotionCancel={onMotionCancel}>
            <ElementMock />
          </LoopingAtom>
        </MotionBehaviourProvider>
      </React.StrictMode>,
    );

    await act(async () => {
      await new Promise<void>(process.nextTick);
    });

    expect(onMotionFinish).toHaveBeenCalledTimes(1);
    expect(onMotionCancel).not.toHaveBeenCalled();
  });

  it('does not restart a looping motion twice when targetDocument preference and replayKey change in the same commit', () => {
    const LoopingAtom = createMotionComponent({
      keyframes: [{ rotate: '0deg' }, { rotate: '360deg' }],
      duration: 1500,
      iterations: Infinity,
    });

    const createTargetDocument = (matches: boolean) =>
      ({
        defaultView: {
          matchMedia: jest.fn().mockReturnValue({
            matches,
            addEventListener: jest.fn(),
            removeEventListener: jest.fn(),
          }),
        },
      } as unknown as Document);

    const docNormal = createTargetDocument(false);
    const docReduced = createTargetDocument(true);
    const docNormalAgain = createTargetDocument(false);

    const onMotionStart = jest.fn();
    const { animateMock, ElementMock } = createElementMock();

    const { rerender } = render(
      <Provider_unstable value={{ targetDocument: docNormal, dir: 'ltr' }}>
        <LoopingAtom replayKey="a" onMotionStart={onMotionStart}>
          <ElementMock />
        </LoopingAtom>
      </Provider_unstable>,
    );

    expect(animateMock).toHaveBeenCalledTimes(1);
    expect(animateMock).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ duration: 1500, iterations: Infinity }),
    );
    expect(onMotionStart).toHaveBeenCalledTimes(1);

    // Same-commit targetDocument preference flip + replayKey change should replay once with the new preference
    rerender(
      <Provider_unstable value={{ targetDocument: docReduced, dir: 'ltr' }}>
        <LoopingAtom replayKey="b" onMotionStart={onMotionStart}>
          <ElementMock />
        </LoopingAtom>
      </Provider_unstable>,
    );

    expect(animateMock).toHaveBeenCalledTimes(2);
    expect(animateMock).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ duration: 1, iterations: 1 }),
    );
    expect(onMotionStart).toHaveBeenCalledTimes(2);

    // Subsequent targetDocument preference flip without replayKey change still reconfigures once
    rerender(
      <Provider_unstable value={{ targetDocument: docNormalAgain, dir: 'ltr' }}>
        <LoopingAtom replayKey="b" onMotionStart={onMotionStart}>
          <ElementMock />
        </LoopingAtom>
      </Provider_unstable>,
    );

    expect(animateMock).toHaveBeenCalledTimes(3);
    expect(animateMock).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ duration: 1500, iterations: Infinity }),
    );
    expect(onMotionStart).toHaveBeenCalledTimes(3);
  });

  it('does not write no-persist inline styles for a looping motion reduced-motion cycle and preserves consumer styles across reconfiguration', () => {
    // @ts-expect-error mock
    delete global.Animation.prototype.persist;

    let mediaMatches = true;
    const mediaChangeListeners: Array<(e: MediaQueryListEvent) => void> = [];
    const targetDocument = {
      defaultView: {
        matchMedia: jest.fn().mockImplementation(() => ({
          matches: mediaMatches,
          addEventListener: jest.fn((_event: string, cb: (e: MediaQueryListEvent) => void) => {
            mediaChangeListeners.push(cb);
          }),
          removeEventListener: jest.fn(),
        })),
      },
    } as unknown as Document;

    const LoopingAtom = createMotionComponent({
      keyframes: [{ rotate: '0deg' }, { rotate: '360deg' }],
      duration: 1500,
      iterations: Infinity,
      reducedMotion: {
        keyframes: [{ opacity: 0.2 }],
        duration: 1,
        iterations: 1,
      },
    });

    const animateMock = jest.fn().mockImplementation(() => ({
      cancel: jest.fn(),
      finish: jest.fn(),
      pause: jest.fn(),
      play: jest.fn(),
      playbackRate: 1,
      onfinish: null,
      oncancel: null,
    }));

    const div = document.createElement('div');
    div.style.color = 'red';
    div.style.opacity = '0.9';
    (div as unknown as { animate: typeof animateMock }).animate = animateMock;

    const ElementMock = React.forwardRef<HTMLDivElement>((_props, ref) => {
      React.useImperativeHandle(ref, () => div);
      return <div>LoopStyleTarget</div>;
    });

    const { rerender } = render(
      <Provider_unstable value={{ targetDocument, dir: 'ltr' }}>
        <MotionBehaviourProvider value="default">
          <LoopingAtom>
            <ElementMock />
          </LoopingAtom>
        </MotionBehaviourProvider>
      </Provider_unstable>,
    );

    // Finite reduced-motion variant of a looping motion does not overwrite inline styles
    expect(div.style.opacity).toBe('0.9');
    expect(div.style.color).toBe('red');

    // Leaving reduced motion cancels the reduced-motion animation without disturbing consumer inline styles
    act(() => {
      mediaMatches = false;
      mediaChangeListeners.forEach(cb => cb({ matches: false } as MediaQueryListEvent));
    });

    expect(div.style.opacity).toBe('0.9');
    expect(div.style.color).toBe('red');

    // Skipping the normal rotation loop keeps consumer inline styles intact
    rerender(
      <Provider_unstable value={{ targetDocument, dir: 'ltr' }}>
        <MotionBehaviourProvider value="skip">
          <LoopingAtom>
            <ElementMock />
          </LoopingAtom>
        </MotionBehaviourProvider>
      </Provider_unstable>,
    );

    expect(div.style.opacity).toBe('0.9');
    expect(div.style.color).toBe('red');
  });

  it('applies a saved playbackRate before imperative play on a finite motion after leaving skip', () => {
    const FiniteAtom = createMotionComponent(motion);
    const imperativeRef = React.createRef<MotionImperativeRef>();

    const callOrder: string[] = [];
    let currentRate = 1;
    const animationMock = {
      persist: jest.fn(),
      cancel: jest.fn(),
      finish: jest.fn(),
      pause: jest.fn(),
      play: jest.fn(() => {
        callOrder.push(`play@${currentRate}`);
      }),
      get playbackRate() {
        return currentRate;
      },
      set playbackRate(rate: number) {
        currentRate = rate;
        callOrder.push(`rate=${rate}`);
      },
      onfinish: null,
      oncancel: null,
    };
    const animateMock = jest.fn().mockReturnValue(animationMock);
    const ElementMock = React.forwardRef<{ animate: typeof animateMock }>((_props, ref) => {
      React.useImperativeHandle(ref, () => ({ animate: animateMock }));
      return <div>FiniteTarget</div>;
    });

    const { rerender } = render(
      <MotionBehaviourProvider value="skip">
        <FiniteAtom imperativeRef={imperativeRef}>
          <ElementMock />
        </FiniteAtom>
      </MotionBehaviourProvider>,
    );

    expect(animateMock).toHaveBeenCalledTimes(1);

    // Request a new playbackRate while skipped
    imperativeRef.current?.setPlaybackRate(0.25);
    expect(currentRate).toBe(1);
    expect(callOrder).toEqual([]);

    // Leaving skip does not recreate or auto-restart the completed finite motion
    rerender(
      <MotionBehaviourProvider value="default">
        <FiniteAtom imperativeRef={imperativeRef}>
          <ElementMock />
        </FiniteAtom>
      </MotionBehaviourProvider>,
    );

    expect(animateMock).toHaveBeenCalledTimes(1);
    expect(animationMock.play).not.toHaveBeenCalled();

    // Explicit imperative play applies the saved playbackRate before playing
    imperativeRef.current?.setPlayState('running');
    expect(callOrder).toEqual(['rate=0.25', 'play@0.25']);
  });

  it('observes the updated skipMotions value inside a callback imperativeRef on skip -> default', () => {
    const FiniteAtom = createMotionComponent(motion);

    const play = jest.fn();
    const animationMock = {
      persist: jest.fn(),
      cancel: jest.fn(),
      finish: jest.fn(),
      pause: jest.fn(),
      play,
      playbackRate: 1,
      onfinish: null,
      oncancel: null,
    };
    const animateMock = jest.fn().mockReturnValue(animationMock);
    const ElementMock = React.forwardRef<{ animate: typeof animateMock }>((_props, ref) => {
      React.useImperativeHandle(ref, () => ({ animate: animateMock }));
      return <div>CallbackRefTarget</div>;
    });

    const { rerender } = render(
      <MotionBehaviourProvider value="skip">
        <FiniteAtom
          imperativeRef={api => {
            api?.setPlayState('running');
          }}
        >
          <ElementMock />
        </FiniteAtom>
      </MotionBehaviourProvider>,
    );

    expect(play).not.toHaveBeenCalled();

    // Switching skip -> default triggers callback imperativeRef before layout effects; play must not be suppressed.
    rerender(
      <MotionBehaviourProvider value="default">
        <FiniteAtom
          imperativeRef={api => {
            api?.setPlayState('running');
          }}
        >
          <ElementMock />
        </FiniteAtom>
      </MotionBehaviourProvider>,
    );

    expect(play).toHaveBeenCalledTimes(1);
  });

  it('seeks finite reverse replays to endTime before applying a negative playbackRate and preserves paused state', () => {
    const FiniteAtom = createMotionComponent({
      keyframes: [{ opacity: 0 }, { opacity: 1 }],
      duration: 500,
    });
    const imperativeRef = React.createRef<MotionImperativeRef>();

    const created: Array<{
      callOrder: string[];
      currentTime: number;
      playbackRate: number;
      pause: jest.Mock;
    }> = [];

    const animateMock = jest.fn().mockImplementation(() => {
      const callOrder: string[] = [];
      let currentTime = 0;
      let playbackRate = 1;
      const pause = jest.fn(() => {
        callOrder.push(`pause@${currentTime}`);
      });
      const anim = {
        persist: jest.fn(),
        cancel: jest.fn(),
        finish: jest.fn(),
        play: jest.fn(),
        pause,
        effect: {
          getComputedTiming: () => ({ endTime: 500 }),
        },
        get currentTime() {
          return currentTime;
        },
        set currentTime(t: number) {
          currentTime = t;
          callOrder.push(`time=${t}`);
        },
        get playbackRate() {
          return playbackRate;
        },
        set playbackRate(rate: number) {
          playbackRate = rate;
          callOrder.push(`rate=${rate}`);
        },
        onfinish: null,
        oncancel: null,
      };
      created.push({
        callOrder,
        get currentTime() {
          return currentTime;
        },
        get playbackRate() {
          return playbackRate;
        },
        pause,
      });
      return anim;
    });

    const ElementMock = React.forwardRef<{ animate: typeof animateMock }>((_props, ref) => {
      React.useImperativeHandle(ref, () => ({ animate: animateMock }));
      return <div>ReverseReplayTarget</div>;
    });

    const { rerender } = render(
      <FiniteAtom imperativeRef={imperativeRef} replayKey={0}>
        <ElementMock />
      </FiniteAtom>,
    );

    // Save negative playback rate and replay while running
    imperativeRef.current?.setPlaybackRate(-1);
    rerender(
      <FiniteAtom imperativeRef={imperativeRef} replayKey={1}>
        <ElementMock />
      </FiniteAtom>,
    );

    expect(created).toHaveLength(2);
    expect(created[1].callOrder).toEqual(['time=500', 'rate=-1']);
    expect(created[1].currentTime).toBe(500);
    expect(created[1].playbackRate).toBe(-1);
    expect(created[1].pause).not.toHaveBeenCalled();

    // Pause and replay again: should seek to endTime, apply -1, and remain paused at endTime
    imperativeRef.current?.setPlayState('paused');
    rerender(
      <FiniteAtom imperativeRef={imperativeRef} replayKey={2}>
        <ElementMock />
      </FiniteAtom>,
    );

    expect(created).toHaveLength(3);
    expect(created[2].callOrder).toEqual(['time=500', 'rate=-1', 'pause@500']);
    expect(created[2].currentTime).toBe(500);
    expect(created[2].playbackRate).toBe(-1);
    expect(created[2].pause).toHaveBeenCalledTimes(1);
  });

  it('does not restart a finite active variant on skip -> default even when the inactive variant is infinite', () => {
    const MixedVariantAtom = createMotionComponent({
      keyframes: [{ opacity: 0 }, { opacity: 1 }],
      duration: 200,
      reducedMotion: {
        keyframes: [{ opacity: 0.4 }, { opacity: 0.8 }],
        duration: 2000,
        iterations: Infinity,
      },
    });

    const animateMock = jest.fn().mockImplementation(() => ({
      persist: jest.fn(),
      cancel: jest.fn(),
      finish: jest.fn(),
      play: jest.fn(),
      pause: jest.fn(),
      playbackRate: 1,
      onfinish: null,
      oncancel: null,
    }));
    const ElementMock = React.forwardRef<{ animate: typeof animateMock }>((_props, ref) => {
      React.useImperativeHandle(ref, () => ({ animate: animateMock }));
      return <div>MixedVariantTarget</div>;
    });

    const { rerender } = render(
      <MotionBehaviourProvider value="default">
        <MixedVariantAtom>
          <ElementMock />
        </MixedVariantAtom>
      </MotionBehaviourProvider>,
    );
    expect(animateMock).toHaveBeenCalledTimes(1);

    // Toggle default -> skip -> default while in normal (finite) mode: should NOT restart
    rerender(
      <MotionBehaviourProvider value="skip">
        <MixedVariantAtom>
          <ElementMock />
        </MixedVariantAtom>
      </MotionBehaviourProvider>,
    );
    rerender(
      <MotionBehaviourProvider value="default">
        <MixedVariantAtom>
          <ElementMock />
        </MixedVariantAtom>
      </MotionBehaviourProvider>,
    );

    expect(animateMock).toHaveBeenCalledTimes(1);
  });

  it('reconfigures to a changed finite reduced-motion variant when exiting skip after preference changed while skipped', () => {
    let mediaMatches = false;
    const mediaChangeListeners: Array<(e: MediaQueryListEvent) => void> = [];
    const targetDocument = {
      defaultView: {
        matchMedia: jest.fn().mockImplementation(() => ({
          matches: mediaMatches,
          addEventListener: jest.fn((_event: string, cb: (e: MediaQueryListEvent) => void) => {
            mediaChangeListeners.push(cb);
          }),
          removeEventListener: jest.fn(),
        })),
      },
    } as unknown as Document;

    const LoopingAtom = createMotionComponent({
      keyframes: [{ rotate: '0deg' }, { rotate: '360deg' }],
      duration: 1500,
      iterations: Infinity,
      reducedMotion: {
        keyframes: [{ opacity: 0.2 }],
        duration: 1,
        iterations: 1,
      },
    });

    const animateMock = jest.fn().mockImplementation(() => ({
      persist: jest.fn(),
      cancel: jest.fn(),
      finish: jest.fn(),
      play: jest.fn(),
      pause: jest.fn(),
      playbackRate: 1,
      onfinish: null,
      oncancel: null,
    }));
    const ElementMock = React.forwardRef<{ animate: typeof animateMock }>((_props, ref) => {
      React.useImperativeHandle(ref, () => ({ animate: animateMock }));
      return <div>SkipPreferenceChangeTarget</div>;
    });

    const { rerender } = render(
      <Provider_unstable value={{ targetDocument, dir: 'ltr' }}>
        <MotionBehaviourProvider value="default">
          <LoopingAtom>
            <ElementMock />
          </LoopingAtom>
        </MotionBehaviourProvider>
      </Provider_unstable>,
    );

    expect(animateMock).toHaveBeenCalledTimes(1);
    expect(animateMock).toHaveBeenLastCalledWith(
      [{ rotate: '0deg' }, { rotate: '360deg' }],
      expect.objectContaining({ iterations: Infinity }),
    );

    // Enter skip
    rerender(
      <Provider_unstable value={{ targetDocument, dir: 'ltr' }}>
        <MotionBehaviourProvider value="skip">
          <LoopingAtom>
            <ElementMock />
          </LoopingAtom>
        </MotionBehaviourProvider>
      </Provider_unstable>,
    );

    // Preference switches to reduced motion (finite variant) while skipped
    act(() => {
      mediaMatches = true;
      mediaChangeListeners.forEach(cb => cb({ matches: true } as MediaQueryListEvent));
    });
    expect(animateMock).toHaveBeenCalledTimes(1);

    // Exiting skip applies the newly selected finite reduced-motion variant
    rerender(
      <Provider_unstable value={{ targetDocument, dir: 'ltr' }}>
        <MotionBehaviourProvider value="default">
          <LoopingAtom>
            <ElementMock />
          </LoopingAtom>
        </MotionBehaviourProvider>
      </Provider_unstable>,
    );

    expect(animateMock).toHaveBeenCalledTimes(2);
    expect(animateMock).toHaveBeenLastCalledWith(
      [{ opacity: 0.2 }],
      expect.objectContaining({ duration: 1, iterations: 1 }),
    );
  });
});
