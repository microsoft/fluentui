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

    // Changed replayKey — imperatively cancel + replay on the existing handle
    rerender(
      <TestAtom replayKey="b">
        <ElementMock />
      </TestAtom>,
    );
    // element.animate() is NOT called again — no new Animation objects created
    expect(animateMock).toHaveBeenCalledTimes(1);
    expect(cancelMock).toHaveBeenCalledTimes(1);
    expect(playMock).toHaveBeenCalledTimes(1);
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

  it('reconfigures only looping atoms on prefers-reduced-motion changes without cancelling finite sibling atoms', async () => {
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

    const MixedAtom = createMotionComponent([
      {
        keyframes: [{ opacity: 0 }, { opacity: 1 }],
        duration: 300,
      },
      {
        keyframes: [{ rotate: '0deg' }, { rotate: '360deg' }],
        duration: 1500,
        iterations: Infinity,
        reducedMotion: {
          duration: 1800,
        },
      },
    ]);

    const createdAnimations: Array<{
      keyframes: Keyframe[];
      persist: jest.Mock;
      cancel: jest.Mock;
      pause: jest.Mock;
      play: jest.Mock;
      playbackRate: number;
      onfinish: null | (() => void);
      oncancel: null | (() => void);
    }> = [];
    const animateMock = jest.fn().mockImplementation((keyframes: Keyframe[]) => {
      const anim = {
        keyframes,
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
      return <div>MixedElement</div>;
    });

    const onMotionCancel = jest.fn();

    render(
      <Provider_unstable value={{ targetDocument, dir: 'ltr' }}>
        <MixedAtom onMotionCancel={onMotionCancel}>
          <ElementMock />
        </MixedAtom>
      </Provider_unstable>,
    );

    expect(createdAnimations).toHaveLength(2);
    const [finiteAnim, initialLoopAnim] = createdAnimations;

    act(() => {
      mediaChangeListener?.({ matches: true } as MediaQueryListEvent);
    });

    await act(async () => {
      await new Promise<void>(process.nextTick);
    });

    // Finite sibling atom must remain untouched; only the looping atom is cancelled and recreated
    expect(finiteAnim.cancel).not.toHaveBeenCalled();
    expect(initialLoopAnim.cancel).toHaveBeenCalledTimes(1);
    expect(createdAnimations).toHaveLength(3);
    expect(animateMock).toHaveBeenLastCalledWith(
      [{ rotate: '0deg' }, { rotate: '360deg' }],
      expect.objectContaining({ duration: 1800, iterations: Infinity }),
    );
    expect(onMotionCancel).not.toHaveBeenCalled();
  });

  it('clears cached paused state on replayKey so subsequent reduced-motion changes stay running', () => {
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
        cancel: jest.fn(),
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

    const { rerender } = render(
      <Provider_unstable value={{ targetDocument, dir: 'ltr' }}>
        <LoopingAtom replayKey={0} imperativeRef={imperativeRef}>
          <ElementMock />
        </LoopingAtom>
      </Provider_unstable>,
    );

    imperativeRef.current?.setPlayState('paused');
    expect(createdAnimations[0].pause).toHaveBeenCalledTimes(1);

    // Replay resumes playback
    rerender(
      <Provider_unstable value={{ targetDocument, dir: 'ltr' }}>
        <LoopingAtom replayKey={1} imperativeRef={imperativeRef}>
          <ElementMock />
        </LoopingAtom>
      </Provider_unstable>,
    );
    expect(createdAnimations[0].play).toHaveBeenCalledTimes(1);

    // A later reduced-motion change should recreate the animation running, not re-paused
    act(() => {
      mediaChangeListener?.({ matches: true } as MediaQueryListEvent);
    });

    expect(createdAnimations).toHaveLength(2);
    expect(createdAnimations[1].pause).not.toHaveBeenCalled();
  });

  it('reconfigures looping motions when params change without remounting children and preserves imperative state', () => {
    const LoopingAtom = createMotionComponent<{ duration?: number }>(({ duration = 1500 }) => ({
      keyframes: [{ rotate: '0deg' }, { rotate: '360deg' }],
      duration,
      iterations: Infinity,
    }));

    const createdAnimations: Array<{
      persist: jest.Mock;
      cancel: jest.Mock;
      pause: jest.Mock;
      play: jest.Mock;
      playbackRate: number;
    }> = [];
    const animateMock = jest.fn().mockImplementation(() => {
      const anim = {
        persist: jest.fn(),
        cancel: jest.fn(),
        pause: jest.fn(),
        play: jest.fn(),
        playbackRate: 1,
      };
      createdAnimations.push(anim);
      return anim;
    });

    let mountCount = 0;
    const TrackedChild = React.forwardRef<{ animate: typeof animateMock }>((_props, ref) => {
      React.useImperativeHandle(ref, () => ({ animate: animateMock }));
      React.useEffect(() => {
        mountCount++;
      }, []);
      return <div>TrackedLoopingChild</div>;
    });

    const imperativeRef = React.createRef<MotionImperativeRef>();

    const { rerender } = render(
      <LoopingAtom duration={1500} imperativeRef={imperativeRef}>
        <TrackedChild />
      </LoopingAtom>,
    );

    expect(mountCount).toBe(1);
    expect(createdAnimations).toHaveLength(1);

    imperativeRef.current?.setPlaybackRate(0.25);
    imperativeRef.current?.setPlayState('paused');

    rerender(
      <LoopingAtom duration={3000} imperativeRef={imperativeRef}>
        <TrackedChild />
      </LoopingAtom>,
    );

    expect(mountCount).toBe(1);
    expect(createdAnimations[0].cancel).toHaveBeenCalledTimes(1);
    expect(createdAnimations).toHaveLength(2);
    expect(animateMock).toHaveBeenLastCalledWith(
      [{ rotate: '0deg' }, { rotate: '360deg' }],
      expect.objectContaining({ duration: 3000, iterations: Infinity }),
    );
    expect(createdAnimations[1].playbackRate).toBe(0.25);
    expect(createdAnimations[1].pause).toHaveBeenCalledTimes(1);
  });
});
