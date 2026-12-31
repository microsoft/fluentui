'use client';

import * as React from 'react';

import { isAnimationRunning } from '../utils/isAnimationRunning';
import type { AnimationHandle, AtomMotion } from '../types';

export const DEFAULT_ANIMATION_OPTIONS: KeyframeEffectOptions = {
  fill: 'forwards',
};

/**
 * Returns whether a Web Animations `fill` mode persists the final keyframe's styles after completion.
 * Only `'forwards'` and `'both'` hold the ending state; `'none'`, `'backwards'`, `'auto'`, and `undefined`
 * (which defaults to `'auto'` per the Web Animations spec) do not.
 *
 * @internal
 */
export function shouldPersistEndKeyframe(fill?: FillMode): boolean {
  return fill === 'forwards' || fill === 'both';
}

// A motion atom's default reduced motion is a simple 1 ms duration.
// But an atom can define a custom reduced motion, overriding keyframes and/or params like duration, easing, iterations, etc.
const DEFAULT_REDUCED_MOTION_ATOM: NonNullable<AtomMotion['reducedMotion']> = {
  duration: 1,
};

type AnimationEntry = {
  animation: Animation;
  isInfinite: boolean;
  resolveFinish?: () => void;
  settledBySkipFinish?: boolean;
};

function isInfiniteAnimation(animation: Animation, params?: KeyframeEffectOptions): boolean {
  if (params?.iterations === Infinity) {
    return true;
  }

  return animation.effect?.getComputedTiming?.()?.endTime === Infinity;
}

/**
 * Creates an animation handle that controls multiple animations.
 * Is used to avoid leaking "element" references from the hook.
 *
 * @param entries
 */
function createHandle(entries: AnimationEntry[]): AnimationHandle {
  return {
    set playbackRate(rate: number) {
      entries.forEach(({ animation }) => {
        animation.playbackRate = rate;
      });
    },
    setMotionEndCallbacks(onfinish: () => void, oncancel: () => void) {
      // Heads up!
      // This could use "Animation:finished", but it's causing a memory leak in Chromium.
      // See: https://issues.chromium.org/u/2/issues/383016426
      const promises = entries.map(entry => {
        entry.settledBySkipFinish = false;

        return new Promise<void>((resolve, reject) => {
          entry.resolveFinish = () => {
            entry.settledBySkipFinish = true;
            resolve();
          };
          entry.animation.onfinish = () => {
            entry.resolveFinish = undefined;
            resolve();
          };
          entry.animation.oncancel = () => {
            entry.resolveFinish = undefined;
            if (!entry.settledBySkipFinish) {
              reject();
            }
          };
        });
      });

      Promise.all(promises)
        .then(() => {
          onfinish();
        })
        .catch(() => {
          oncancel();
        });
    },
    isRunning() {
      return entries.some(({ animation }) => isAnimationRunning(animation));
    },

    dispose: () => {
      entries.length = 0;
    },

    cancel: () => {
      entries.forEach(({ animation }) => {
        animation.cancel();
      });
    },
    pause: () => {
      entries.forEach(({ animation }) => {
        animation.pause();
      });
    },
    play: () => {
      entries.forEach(({ animation }) => {
        animation.play();
      });
    },
    finish: () => {
      entries.forEach(entry => {
        if (entry.isInfinite || isInfiniteAnimation(entry.animation)) {
          // Infinite animations have no finite end time, so calling native Animation.finish()
          // throws InvalidStateError. Resolve any pending finish callback and cancel so the
          // element restores its underlying static appearance.
          const resolveFinish = entry.resolveFinish;
          entry.resolveFinish = undefined;
          entry.settledBySkipFinish = true;
          resolveFinish?.();
          entry.animation.cancel();
          return;
        }

        entry.animation.finish();
      });
    },
    reverse: () => {
      // Heads up!
      //
      // This is used for the interruptible motion. If the animation is running, we need to reverse it.
      //
      // TODO: what do with animations that have "delay"?
      // TODO: what do with animations that have different "durations"?

      entries.forEach(({ animation }) => {
        animation.reverse();
      });
    },
  };
}

function useAnimateAtomsInSupportedEnvironment() {
  // eslint-disable-next-line @nx/workspace-no-restricted-globals
  const SUPPORTS_PERSIST = typeof window !== 'undefined' && typeof window.Animation?.prototype.persist === 'function';

  return React.useCallback(
    (
      element: HTMLElement,
      value: AtomMotion | AtomMotion[],
      options: {
        isReducedMotion: boolean;
      },
    ): AnimationHandle => {
      const atoms = Array.isArray(value) ? value : [value];
      const { isReducedMotion } = options;

      const entries = atoms
        .map(motion => {
          // Grab the custom reduced motion definition if it exists, or fall back to the default reduced motion.
          // Infinite atoms without an explicit reducedMotion override become finite (1 iteration) so default
          // reduced motion stops the loop instead of spinning at 1 ms per cycle.
          const { keyframes: motionKeyframes, reducedMotion, target, ...params } = motion;
          const targetElement = target ?? element;
          const defaultReducedMotion: NonNullable<AtomMotion['reducedMotion']> =
            params.iterations === Infinity
              ? { ...DEFAULT_REDUCED_MOTION_ATOM, iterations: 1 }
              : DEFAULT_REDUCED_MOTION_ATOM;
          // Grab the reduced motion keyframes if they exist, or fall back to the regular keyframes.
          const { keyframes: reducedMotionKeyframes = motionKeyframes, ...reducedMotionParams } =
            reducedMotion ?? defaultReducedMotion;

          const animationKeyframes: Keyframe[] = isReducedMotion ? reducedMotionKeyframes : motionKeyframes;
          const animationParams: KeyframeEffectOptions = {
            ...DEFAULT_ANIMATION_OPTIONS,
            ...params,

            // Use reduced motion overrides (e.g. duration, easing) when reduced motion is enabled
            ...(isReducedMotion && reducedMotionParams),
          };

          try {
            // Firefox can throw an error when calling `element.animate()`.
            // See: https://github.com/microsoft/fluentui/issues/33902
            const animation = targetElement.animate(animationKeyframes, animationParams);
            if (!animation) {
              return null;
            }

            const isInfinite = isInfiniteAnimation(animation, animationParams);

            if (SUPPORTS_PERSIST) {
              // Chromium browsers can return null when calling `element.animate()`.
              // Custom target shims may also return an Animation-like object without `persist()`.
              // See: https://github.com/microsoft/fluentui/issues/33902
              if (typeof animation.persist === 'function') {
                animation.persist();
              }
            } else if (!isInfinite && 'style' in targetElement && shouldPersistEndKeyframe(animationParams.fill)) {
              const resultKeyframe = animationKeyframes[animationKeyframes.length - 1];
              Object.assign((targetElement as HTMLElement | SVGElement).style ?? {}, resultKeyframe);
            }

            return { animation, isInfinite } as AnimationEntry;
          } catch (e) {
            return null;
          }
        })
        .filter((entry): entry is AnimationEntry => entry !== null);

      return createHandle(entries);
    },
    [SUPPORTS_PERSIST],
  );
}

/**
 * In test environments, this hook is used to delay the execution of a callback until the next render. This is necessary
 * to ensure that the callback is not executed synchronously, which would cause the test to fail.
 *
 * @see https://github.com/microsoft/fluentui/issues/31701
 */
function useAnimateAtomsInTestEnvironment() {
  const [count, setCount] = React.useState(0);
  const callbacksRef = React.useRef<Array<() => void>>([]);

  const realAnimateAtoms = useAnimateAtomsInSupportedEnvironment();

  React.useEffect(() => {
    if (count > 0) {
      const callbacks = callbacksRef.current;
      callbacksRef.current = [];
      callbacks.forEach(cb => cb());
    }
  }, [count]);

  return React.useCallback(
    (
      element: HTMLElement,
      value: AtomMotion | AtomMotion[],
      options: {
        isReducedMotion: boolean;
      },
    ): AnimationHandle => {
      const atoms = Array.isArray(value) ? value : [value];
      const ELEMENT_SUPPORTS_WEB_ANIMATIONS =
        typeof element.animate === 'function' || atoms.some(atom => typeof atom.target?.animate === 'function');

      // Heads up!
      // If the environment supports Web Animations API, we can use the native implementation.
      if (ELEMENT_SUPPORTS_WEB_ANIMATIONS) {
        return realAnimateAtoms(element, value, options);
      }

      return {
        setMotionEndCallbacks(onfinish: () => void) {
          callbacksRef.current.push(onfinish);
          setCount(v => v + 1);
        },

        set playbackRate(rate: number) {
          /* no-op */
        },
        isRunning() {
          return false;
        },

        dispose() {
          /* no-op */
        },

        cancel() {
          /* no-op */
        },
        pause() {
          /* no-op */
        },
        play() {
          /* no-op */
        },
        finish() {
          /* no-op */
        },
        reverse() {
          /* no-op */
        },
      };
    },
    [realAnimateAtoms],
  );
}

/**
 * @internal
 */
export function useAnimateAtoms(): (
  element: HTMLElement,
  value: AtomMotion | AtomMotion[],
  options: { isReducedMotion: boolean },
) => AnimationHandle {
  if (process.env.NODE_ENV === 'test') {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    return useAnimateAtomsInTestEnvironment();
  }

  // eslint-disable-next-line react-hooks/rules-of-hooks
  return useAnimateAtomsInSupportedEnvironment();
}
