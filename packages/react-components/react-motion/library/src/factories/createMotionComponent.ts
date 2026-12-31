'use client';

import type { JSXElement } from '@fluentui/react-utilities';
import { useEventCallback, useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import * as React from 'react';

import { useAnimateAtoms } from '../hooks/useAnimateAtoms';
import { useMotionImperativeRef } from '../hooks/useMotionImperativeRef';
import type { MotionImperativeState } from '../hooks/useMotionImperativeRef';
import { useIsReducedMotion } from '../hooks/useIsReducedMotion';
import { useChildElement } from '../utils/useChildElement';
import type { AtomMotion, AtomMotionFn, MotionParam, MotionImperativeRef, AnimationHandle } from '../types';
import { useMotionBehaviourContext } from '../contexts/MotionBehaviourContext';

function isLoopingAtom(atom: AtomMotion): boolean {
  return atom.iterations === Infinity || atom.reducedMotion?.iterations === Infinity;
}

function areParamsEqual<T extends Record<string, MotionParam>>(a: T, b: T): boolean {
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) {
    return false;
  }

  for (const key of aKeys) {
    if (a[key] !== b[key]) {
      return false;
    }
  }

  return true;
}

type LoopingCompositeHandle = AnimationHandle & {
  rewireLooping: (nextLooping: AnimationHandle | undefined) => void;
};

/**
 * Wraps optional finite atoms and dynamically replaceable looping atoms behind a single
 * AnimationHandle so looping atoms can be reconfigured (on reduced-motion or param changes)
 * without cancelling or restarting sibling finite atoms.
 */
function createLoopingCompositeHandle(
  finiteHandle: AnimationHandle | undefined,
  getLoopingHandle: () => AnimationHandle | undefined,
): LoopingCompositeHandle {
  const getHandles = (): AnimationHandle[] => {
    const handles: AnimationHandle[] = [];
    if (finiteHandle) {
      handles.push(finiteHandle);
    }
    const looping = getLoopingHandle();
    if (looping) {
      handles.push(looping);
    }
    return handles;
  };

  let endCallbacks: { onfinish: () => void; oncancel: () => void } | undefined;
  let finiteDone = !finiteHandle;
  let loopingDone = !getLoopingHandle();
  let ended = false;

  const notifyFinishIfDone = () => {
    if (!ended && finiteDone && loopingDone) {
      ended = true;
      endCallbacks?.onfinish();
    }
  };

  const notifyCancel = () => {
    if (!ended) {
      ended = true;
      endCallbacks?.oncancel();
    }
  };

  const wireLoopingCallbacks = (looping: AnimationHandle | undefined) => {
    if (!endCallbacks) {
      loopingDone = !looping;
      return;
    }

    if (!looping) {
      loopingDone = true;
      notifyFinishIfDone();
      return;
    }

    ended = false;
    loopingDone = false;
    looping.setMotionEndCallbacks(
      () => {
        if (getLoopingHandle() === looping) {
          loopingDone = true;
          notifyFinishIfDone();
        }
      },
      () => {
        if (getLoopingHandle() === looping) {
          notifyCancel();
        }
      },
    );
  };

  return {
    set playbackRate(rate: number) {
      getHandles().forEach(handle => {
        handle.playbackRate = rate;
      });
    },
    setMotionEndCallbacks(onfinish: () => void, oncancel: () => void) {
      endCallbacks = { onfinish, oncancel };
      ended = false;
      finiteDone = !finiteHandle;
      loopingDone = !getLoopingHandle();

      if (finiteHandle) {
        finiteHandle.setMotionEndCallbacks(
          () => {
            finiteDone = true;
            notifyFinishIfDone();
          },
          () => {
            notifyCancel();
          },
        );
      }

      wireLoopingCallbacks(getLoopingHandle());
    },
    rewireLooping(nextLooping: AnimationHandle | undefined) {
      wireLoopingCallbacks(nextLooping);
    },
    isRunning() {
      return getHandles().some(handle => handle.isRunning());
    },
    dispose() {
      getHandles().forEach(handle => {
        handle.dispose();
      });
    },
    cancel() {
      getHandles().forEach(handle => {
        handle.cancel();
      });
    },
    pause() {
      getHandles().forEach(handle => {
        handle.pause();
      });
    },
    play() {
      getHandles().forEach(handle => {
        handle.play();
      });
    },
    finish() {
      getHandles().forEach(handle => {
        handle.finish();
      });
    },
    reverse() {
      getHandles().forEach(handle => {
        handle.reverse();
      });
    },
  };
}

/**
 * A private symbol to store the motion definition on the component for variants.
 *
 * @internal
 */
export const MOTION_DEFINITION = Symbol('MOTION_DEFINITION');

export type MotionComponentProps = {
  children: JSXElement;

  /** Provides imperative controls for the animation. */
  imperativeRef?: React.Ref<MotionImperativeRef | undefined>;

  /**
   * Callback that is called when the whole motion finishes.
   *
   * A motion definition can contain multiple animations and therefore multiple "finish" events. The callback is
   * triggered once all animations have finished with "null" instead of an event object to avoid ambiguity.
   */
  // eslint-disable-next-line @nx/workspace-consistent-callback-type -- EventHandler<T> does not support "null"
  onMotionFinish?: (ev: null) => void;

  /**
   * Callback that is called when the whole motion is cancelled.
   *
   * A motion definition can contain multiple animations and therefore multiple "cancel" events. The callback is
   * triggered once all animations have been cancelled with "null" instead of an event object to avoid ambiguity.
   */
  // eslint-disable-next-line @nx/workspace-consistent-callback-type -- EventHandler<T> does not support "null"
  onMotionCancel?: (ev: null) => void;

  /**
   * Callback that is called when the whole motion starts.
   *
   * A motion definition can contain multiple animations and therefore multiple "start" events. The callback is
   * triggered when the first animation is started. There is no official "start" event with the Web Animations API.
   * so the callback is triggered with "null".
   */
  // eslint-disable-next-line @nx/workspace-consistent-callback-type -- EventHandler<T> does not support "null"
  onMotionStart?: (ev: null) => void;

  /**
   * When this value changes, the animation replays from the start on the same DOM element,
   * cancelling any in-progress animation, without remounting the component or its children.
   *
   * **Why not just use a React `key`?** Changing a React `key` forces a full unmount and
   * remount of the subtree: DOM nodes are destroyed and recreated, focus is lost, and any
   * child state is reset. `replayKey` avoids all of that — only the animation effect reruns
   * while the DOM and component state remain intact.
   *
   * Use this when you want to retrigger a motion in response to a state change (e.g. a user
   * action or a data update) while preserving DOM continuity. It is the declarative equivalent
   * of calling `imperativeRef.current.play()` but driven by a prop rather than a ref call.
   *
   * @example
   * ```tsx
   * // Replay a Fade.In each time the user clicks "Refresh"
   * const [replayKey, setReplayKey] = React.useState(0);
   * <Fade.In replayKey={replayKey}>
   *   <div>Content</div>
   * </Fade.In>
   * <button onClick={() => setReplayKey(k => k + 1)}>Refresh</button>
   * ```
   */
  replayKey?: string | number;
};

export type MotionComponent<MotionParams extends Record<string, MotionParam> = {}> = React.FC<
  MotionComponentProps & MotionParams
> & {
  [MOTION_DEFINITION]: AtomMotionFn<MotionParams>;
};

/**
 * Creates a component that will animate the children using the provided motion.
 *
 * @param value - A motion definition.
 */
export function createMotionComponent<MotionParams extends Record<string, MotionParam> = {}>(
  value: AtomMotion | AtomMotion[] | AtomMotionFn<MotionParams>,
): MotionComponent<MotionParams> {
  const Atom: React.FC<MotionComponentProps & MotionParams> = props => {
    const {
      children,
      imperativeRef,
      onMotionFinish: onMotionFinishProp,
      onMotionStart: onMotionStartProp,
      onMotionCancel: onMotionCancelProp,
      replayKey,
      ..._rest
    } = props;
    const params = _rest as Exclude<typeof props, MotionComponentProps>;
    const [child, childRef] = useChildElement(children);

    const imperativeStateRef = React.useRef<MotionImperativeState>({});
    const handleRef = useMotionImperativeRef(imperativeRef, imperativeStateRef);
    const isInitialRender = React.useRef(true);
    const isLoopingRef = React.useRef(false);
    const loopingHandleRef = React.useRef<AnimationHandle | undefined>(undefined);
    const compositeHandleRef = React.useRef<LoopingCompositeHandle | undefined>(undefined);
    const [reducedMotionEpoch, setReducedMotionEpoch] = React.useState(0);
    const lastReducedMotionEpochRef = React.useRef(0);
    const skipMotions = useMotionBehaviourContext() === 'skip';
    const optionsRef = React.useRef<{ skipMotions: boolean; params: MotionParams }>({
      skipMotions,
      params,
    });

    const animateAtoms = useAnimateAtoms();
    const isReducedMotion = useIsReducedMotion(() => {
      if (isLoopingRef.current) {
        setReducedMotionEpoch(epoch => epoch + 1);
      }
    });

    const onMotionStart = useEventCallback(() => {
      onMotionStartProp?.(null);
    });

    const onMotionFinish = useEventCallback(() => {
      onMotionFinishProp?.(null);
    });

    const onMotionCancel = useEventCallback(() => {
      onMotionCancelProp?.(null);
    });

    const applyImperativeState = React.useCallback((handle: AnimationHandle) => {
      if (!optionsRef.current.skipMotions) {
        if (imperativeStateRef.current.playbackRate !== undefined) {
          handle.playbackRate = imperativeStateRef.current.playbackRate;
        }
        if (imperativeStateRef.current.playState === 'paused') {
          handle.pause();
        }
      }
    }, []);

    // Stable callback (all deps are refs or useEventCallback) that activates a handle for a new playback cycle.
    //
    // TODO: consider moving the cancel+play+rewire sequence into a handle.replay() method on AnimationHandle,
    // keeping pure animation sequencing on the handle and React callbacks here in the component.
    const activateAnimationHandle = React.useCallback(
      (handle: AnimationHandle) => {
        onMotionStart();
        handle.setMotionEndCallbacks(onMotionFinish, () => {
          if (handleRef.current === handle) {
            onMotionCancel();
          }
        });
        if (optionsRef.current.skipMotions) {
          handle.finish();
        }
      },
      [handleRef, onMotionStart, onMotionFinish, onMotionCancel],
    );

    const reconfigureLooping = React.useCallback(() => {
      const element = childRef.current;
      const compositeHandle = compositeHandleRef.current;
      if (!element || !compositeHandle) {
        return;
      }

      const prevLooping = loopingHandleRef.current;
      loopingHandleRef.current = undefined;
      prevLooping?.cancel();

      const atoms = typeof value === 'function' ? value({ element, ...optionsRef.current.params }) : value;
      const atomList = Array.isArray(atoms) ? atoms : [atoms];
      const nextLoopingAtoms = atomList.filter(isLoopingAtom);

      if (nextLoopingAtoms.length === 0) {
        compositeHandle.rewireLooping(undefined);
        return;
      }

      const nextLooping = animateAtoms(element, nextLoopingAtoms, { isReducedMotion: isReducedMotion() });
      loopingHandleRef.current = nextLooping;
      compositeHandle.rewireLooping(nextLooping);

      if (optionsRef.current.skipMotions) {
        nextLooping.finish();
      } else {
        applyImperativeState(nextLooping);
      }
    }, [animateAtoms, applyImperativeState, childRef, isReducedMotion]);

    useIsomorphicLayoutEffect(() => {
      // Heads up!
      // We store the params in a ref to avoid restarting finite animations when params change.
      // Looping atoms reconfigure in place when reduced motion or params change, preserving DOM and imperative state.
      const prevParams = optionsRef.current.params;
      optionsRef.current = { skipMotions, params };

      if (isInitialRender.current || !isLoopingRef.current) {
        lastReducedMotionEpochRef.current = reducedMotionEpoch;
        return;
      }

      const reducedMotionChanged = lastReducedMotionEpochRef.current !== reducedMotionEpoch;
      lastReducedMotionEpochRef.current = reducedMotionEpoch;

      if (reducedMotionChanged || !areParamsEqual(prevParams, params)) {
        reconfigureLooping();
      }
    });

    useIsomorphicLayoutEffect(() => {
      const element = childRef.current;

      if (element) {
        const atoms = typeof value === 'function' ? value({ element, ...optionsRef.current.params }) : value;
        const atomList = Array.isArray(atoms) ? atoms : [atoms];
        const finiteAtoms = atomList.filter(atom => !isLoopingAtom(atom));
        const loopingAtoms = atomList.filter(isLoopingAtom);
        const reduced = isReducedMotion();

        if (loopingAtoms.length === 0) {
          isLoopingRef.current = false;
          loopingHandleRef.current = undefined;
          compositeHandleRef.current = undefined;

          const handle = animateAtoms(element, atoms, { isReducedMotion: reduced });
          handleRef.current = handle;
          activateAnimationHandle(handle);
          applyImperativeState(handle);

          return () => {
            handle.cancel();
          };
        }

        isLoopingRef.current = true;
        const finiteHandle =
          finiteAtoms.length > 0 ? animateAtoms(element, finiteAtoms, { isReducedMotion: reduced }) : undefined;
        const loopingHandle = animateAtoms(element, loopingAtoms, { isReducedMotion: reduced });
        loopingHandleRef.current = loopingHandle;

        const compositeHandle = createLoopingCompositeHandle(finiteHandle, () => loopingHandleRef.current);
        compositeHandleRef.current = compositeHandle;
        handleRef.current = compositeHandle;
        activateAnimationHandle(compositeHandle);
        applyImperativeState(compositeHandle);

        return () => {
          const activeLooping = loopingHandleRef.current;
          loopingHandleRef.current = undefined;
          compositeHandleRef.current = undefined;
          finiteHandle?.cancel();
          activeLooping?.cancel();
        };
      }
    }, [animateAtoms, applyImperativeState, childRef, handleRef, isReducedMotion, activateAnimationHandle]);

    // Skips initial mount; on replayKey changes, reuses existing Animation objects via cancel+play
    // rather than recreating them, preserving DOM continuity.
    useIsomorphicLayoutEffect(() => {
      if (isInitialRender.current) {
        return;
      }

      const handle = handleRef.current;
      if (handle) {
        imperativeStateRef.current.playState = 'running';
        handle.cancel();
        handle.play();
        activateAnimationHandle(handle);
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps -- replayKey is intentionally the only trigger; other deps are stable refs/callbacks
    }, [replayKey]);

    useIsomorphicLayoutEffect(() => {
      isInitialRender.current = false;

      return () => {
        isInitialRender.current = true;
      };
    }, []);

    return child;
  };

  return Object.assign(Atom, {
    // Heads up!
    // Always normalize it to a function to simplify types
    [MOTION_DEFINITION]: typeof value === 'function' ? value : () => value,
  });
}
