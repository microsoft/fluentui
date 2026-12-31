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
// For infinite atoms that omit `reducedMotion`, also cap `iterations` to 1 to avoid a 1 ms infinite strobe.
// When an atom provides an explicit `reducedMotion` object, its partial overrides merge directly with the base params.
const DEFAULT_REDUCED_MOTION_ATOM: NonNullable<AtomMotion['reducedMotion']> = {
  duration: 1,
};

const DEFAULT_INFINITE_REDUCED_MOTION_ATOM: NonNullable<AtomMotion['reducedMotion']> = {
  duration: 1,
  iterations: 1,
};

type AnimationEntry = {
  animation: Animation;
  isInfinite: boolean;
  resolveFinish?: () => void;
  settledBySkipFinish?: boolean;
  restorePersistedStyles?: () => void;
  releasePersistedStyles?: () => void;
};

type StyleSnapshot = {
  exists: boolean;
  value: string | number | undefined;
  priority: string;
};

type StyleOwnerRecord = {
  id: symbol;
  written: StyleSnapshot;
};

type PropertyOwnership = {
  base: StyleSnapshot;
  stack: StyleOwnerRecord[];
};

const KEYFRAME_METADATA_KEYS = new Set(['offset', 'easing', 'composite']);

// Tracks no-persist fallback inline style ownership per style object and property across atoms and handles.
// WeakMap ensures detached elements/style declarations are garbage-collected without leaking.
const fallbackStyleOwnership = new WeakMap<object, Map<string, PropertyOwnership>>();

function hasCssStyleDeclarationApi(style: CSSStyleDeclaration): boolean {
  return (
    typeof style.length === 'number' &&
    typeof style.item === 'function' &&
    typeof style.getPropertyValue === 'function' &&
    typeof style.getPropertyPriority === 'function' &&
    typeof style.setProperty === 'function' &&
    typeof style.removeProperty === 'function'
  );
}

function toCssPropertyName(key: string): string {
  return key.startsWith('--') ? key : key.replace(/[A-Z]/g, match => `-${match.toLowerCase()}`);
}

function snapshotsEqual(a: StyleSnapshot, b: StyleSnapshot): boolean {
  return a.exists === b.exists && a.value === b.value && a.priority === b.priority;
}

function snapshotCssStyleDeclaration(style: CSSStyleDeclaration): Map<string, StyleSnapshot> {
  const snapshot = new Map<string, StyleSnapshot>();
  for (let i = 0; i < style.length; i++) {
    const prop = style.item(i);
    snapshot.set(prop, {
      exists: true,
      value: style.getPropertyValue(prop),
      priority: style.getPropertyPriority(prop),
    });
  }
  return snapshot;
}

function readCssProp(style: CSSStyleDeclaration, prop: string): StyleSnapshot {
  const value = style.getPropertyValue(prop);
  const priority = style.getPropertyPriority(prop);
  if (value !== '' || priority !== '') {
    return { exists: true, value, priority };
  }
  // Distinguish explicitly present empty custom properties from unset properties.
  for (let i = 0; i < style.length; i++) {
    if (style.item(i) === prop) {
      return { exists: true, value, priority };
    }
  }
  return { exists: false, value: '', priority: '' };
}

function removeCssProp(style: CSSStyleDeclaration, prop: string): void {
  style.removeProperty(prop);
  if (!prop.startsWith('--')) {
    const camelKey = prop.replace(/-([a-z])/g, (_, ch: string) => ch.toUpperCase());
    (style as unknown as Record<string, string>)[camelKey] = '';
  }
}

function writeCssProp(style: CSSStyleDeclaration, prop: string, snapshot: StyleSnapshot): void {
  if (!snapshot.exists) {
    removeCssProp(style, prop);
  } else {
    style.setProperty(prop, String(snapshot.value ?? ''), snapshot.priority);
  }
}

function applyKeyframeToStyle(style: CSSStyleDeclaration, keyframe: Keyframe, useCssApi: boolean): void {
  const styleRecord = style as unknown as Record<string, string | number | undefined>;
  for (const key of Object.keys(keyframe)) {
    if (KEYFRAME_METADATA_KEYS.has(key)) {
      continue;
    }

    const value = keyframe[key];
    if (value === undefined || value === null) {
      continue;
    }

    if (key.startsWith('--') && useCssApi) {
      style.setProperty(key, String(value));
    } else {
      styleRecord[key] = value;
    }
  }
}

function getOwnershipMap(style: object): Map<string, PropertyOwnership> {
  let map = fallbackStyleOwnership.get(style);
  if (!map) {
    map = new Map<string, PropertyOwnership>();
    fallbackStyleOwnership.set(style, map);
  }
  return map;
}

function applyPersistedKeyframeStyles(
  targetElement: Element,
  style: CSSStyleDeclaration,
  keyframe: Keyframe,
): { restore: () => void; release: () => void } {
  const useCssApi = hasCssStyleDeclarationApi(style);
  const styleRecord = style as unknown as Record<string, string | number | undefined>;
  const ownershipMap = getOwnershipMap(style);
  const ownedProps: Array<{ prop: string; id: symbol }> = [];

  if (useCssApi) {
    const before = snapshotCssStyleDeclaration(style);
    const beforeOwned = new Map<string, StyleSnapshot>();
    for (const prop of ownershipMap.keys()) {
      beforeOwned.set(prop, before.get(prop) ?? readCssProp(style, prop));
    }

    // Probe expanded CSSOM property names on a detached element so shorthands whose longhands
    // happen to match existing values still register ownership cleanly.
    const probeProps = new Set<string>();
    const probeStyle = targetElement.ownerDocument?.createElement?.('div')?.style;
    if (probeStyle && hasCssStyleDeclarationApi(probeStyle)) {
      applyKeyframeToStyle(probeStyle, keyframe, true);
      for (let i = 0; i < probeStyle.length; i++) {
        probeProps.add(probeStyle.item(i));
      }
    } else {
      for (const key of Object.keys(keyframe)) {
        if (!KEYFRAME_METADATA_KEYS.has(key) && keyframe[key] !== undefined && keyframe[key] !== null) {
          probeProps.add(toCssPropertyName(key));
        }
      }
    }

    applyKeyframeToStyle(style, keyframe, true);
    const after = snapshotCssStyleDeclaration(style);

    const affectedProps = new Set<string>(probeProps);
    for (const [prop, afterSnap] of after) {
      const beforeSnap = before.get(prop);
      if (!beforeSnap || !snapshotsEqual(beforeSnap, afterSnap)) {
        affectedProps.add(prop);
      }
    }
    for (const prop of before.keys()) {
      if (!after.has(prop)) {
        affectedProps.add(prop);
      }
    }

    for (const prop of affectedProps) {
      const prevSnap = before.get(prop) ?? { exists: false, value: '', priority: '' };
      const prevComparable = beforeOwned.get(prop) ?? prevSnap;
      const writtenSnap = after.get(prop) ?? readCssProp(style, prop);

      let ownership = ownershipMap.get(prop);
      if (!ownership) {
        ownership = { base: prevSnap, stack: [] };
        ownershipMap.set(prop, ownership);
      } else {
        const top = ownership.stack[ownership.stack.length - 1];
        if (!top || !snapshotsEqual(prevComparable, top.written)) {
          // A consumer edit occurred before this atom wrote; rebase ownership on the consumer's value.
          ownership.base = prevSnap;
          ownership.stack = [];
        }
      }

      const id = Symbol();
      ownership.stack.push({ id, written: writtenSnap });
      ownedProps.push({ prop, id });
    }
  } else {
    for (const key of Object.keys(keyframe)) {
      if (KEYFRAME_METADATA_KEYS.has(key)) {
        continue;
      }

      const value = keyframe[key];
      if (value === undefined || value === null) {
        continue;
      }

      const prevSnap: StyleSnapshot = {
        exists: Object.prototype.hasOwnProperty.call(styleRecord, key) && styleRecord[key] !== undefined,
        value: styleRecord[key],
        priority: '',
      };

      styleRecord[key] = value;

      const writtenSnap: StyleSnapshot = {
        exists: Object.prototype.hasOwnProperty.call(styleRecord, key) && styleRecord[key] !== undefined,
        value: styleRecord[key],
        priority: '',
      };

      let ownership = ownershipMap.get(key);
      if (!ownership) {
        ownership = { base: prevSnap, stack: [] };
        ownershipMap.set(key, ownership);
      } else {
        const top = ownership.stack[ownership.stack.length - 1];
        if (!top || !snapshotsEqual(prevSnap, top.written)) {
          ownership.base = prevSnap;
          ownership.stack = [];
        }
      }

      const id = Symbol();
      ownership.stack.push({ id, written: writtenSnap });
      ownedProps.push({ prop: key, id });
    }
  }

  const cleanupEmptyMap = () => {
    if (ownershipMap.size === 0) {
      fallbackStyleOwnership.delete(style);
    }
  };

  const restore = () => {
    const removals: string[] = [];
    const writes: Array<{ prop: string; snapshot: StyleSnapshot }> = [];

    for (let i = ownedProps.length - 1; i >= 0; i--) {
      const { prop, id } = ownedProps[i];
      const ownership = ownershipMap.get(prop);
      if (!ownership) {
        continue;
      }

      const idx = ownership.stack.findIndex(item => item.id === id);
      if (idx === -1) {
        continue;
      }

      if (idx < ownership.stack.length - 1) {
        // Another active owner sits above this one; remove our entry without disturbing the current inline style.
        ownership.stack.splice(idx, 1);
        continue;
      }

      const top = ownership.stack[idx];
      const currentSnap: StyleSnapshot = useCssApi
        ? readCssProp(style, prop)
        : {
            exists: Object.prototype.hasOwnProperty.call(styleRecord, prop) && styleRecord[prop] !== undefined,
            value: styleRecord[prop],
            priority: '',
          };

      if (!snapshotsEqual(currentSnap, top.written)) {
        // Consumer modified the property after this owner wrote; drop ownership so older owners
        // in the same or earlier handles do not overwrite the consumer's edit.
        ownershipMap.delete(prop);
        continue;
      }

      ownership.stack.pop();
      const targetSnap =
        ownership.stack.length > 0 ? ownership.stack[ownership.stack.length - 1].written : ownership.base;

      if (ownership.stack.length === 0) {
        ownershipMap.delete(prop);
      }

      if (!targetSnap.exists) {
        removals.push(prop);
      } else {
        writes.push({ prop, snapshot: targetSnap });
      }
    }

    // Remove newly introduced properties (including shorthands in non-expanding engines) before
    // restoring existing longhand declarations and priorities.
    for (const prop of removals) {
      if (useCssApi) {
        removeCssProp(style, prop);
      } else {
        delete styleRecord[prop];
      }
    }
    for (const { prop, snapshot } of writes) {
      if (useCssApi) {
        writeCssProp(style, prop, snapshot);
      } else {
        styleRecord[prop] = snapshot.value;
      }
    }

    cleanupEmptyMap();
  };

  const release = () => {
    for (const { prop, id } of ownedProps) {
      const ownership = ownershipMap.get(prop);
      if (!ownership) {
        continue;
      }

      const idx = ownership.stack.findIndex(item => item.id === id);
      if (idx === -1) {
        continue;
      }

      if (idx === ownership.stack.length - 1) {
        // Disposing the top owner commits its persisted value as the final state, superseding older owners.
        ownershipMap.delete(prop);
      } else {
        // Disposing an underlying owner commits its value as the new baseline, superseding any owners below it.
        ownership.base = ownership.stack[idx].written;
        ownership.stack.splice(0, idx + 1);
      }
    }

    cleanupEmptyMap();
  };

  return { restore, release };
}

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
        if (entry.settledBySkipFinish) {
          return Promise.resolve();
        }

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

      Promise.all(promises).then(
        () => {
          onfinish();
        },
        () => {
          oncancel();
        },
      );
    },
    isRunning() {
      return entries.some(({ animation }) => isAnimationRunning(animation));
    },

    dispose: () => {
      entries.forEach(entry => {
        entry.releasePersistedStyles?.();
        entry.releasePersistedStyles = undefined;
        entry.restorePersistedStyles = undefined;
      });
      entries.length = 0;
    },

    cancel: () => {
      // Restore no-persist fallback inline styles in reverse order before cancelling so retiring
      // a cycle (e.g. leaving a finite reduced-motion variant) removes stale inline properties.
      for (let i = entries.length - 1; i >= 0; i--) {
        entries[i].restorePersistedStyles?.();
        entries[i].restorePersistedStyles = undefined;
        entries[i].releasePersistedStyles = undefined;
      }

      entries.forEach(({ animation }) => {
        animation.cancel();
      });
    },
    seekToEnd: () => {
      entries.forEach(entry => {
        if (entry.isInfinite || isInfiniteAnimation(entry.animation)) {
          return;
        }

        const endTime = entry.animation.effect?.getComputedTiming?.()?.endTime;
        if (typeof endTime === 'number' && Number.isFinite(endTime)) {
          entry.animation.currentTime = endTime;
        }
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
          if (entry.settledBySkipFinish) {
            return;
          }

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

        // Calling native Animation.finish() with playbackRate === 0 throws InvalidStateError.
        if (entry.animation.playbackRate === 0) {
          entry.animation.playbackRate = 1;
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
          const { keyframes: motionKeyframes, reducedMotion, target, ...params } = motion;
          const resolvedReducedMotion =
            reducedMotion ??
            (params.iterations === Infinity ? DEFAULT_INFINITE_REDUCED_MOTION_ATOM : DEFAULT_REDUCED_MOTION_ATOM);
          const targetElement = target ?? element;
          // Grab the reduced motion keyframes if they exist, or fall back to the regular keyframes.
          const { keyframes: reducedMotionKeyframes = motionKeyframes, ...reducedMotionParams } = resolvedReducedMotion;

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
            let restorePersistedStyles: (() => void) | undefined;
            let releasePersistedStyles: (() => void) | undefined;

            if (SUPPORTS_PERSIST) {
              // Chromium browsers can return null when calling `element.animate()`.
              // Custom target shims may also return an Animation-like object without `persist()`.
              // See: https://github.com/microsoft/fluentui/issues/33902
              if (typeof animation.persist === 'function') {
                animation.persist();
              }
            } else if (!isInfinite && 'style' in targetElement && shouldPersistEndKeyframe(animationParams.fill)) {
              const resultKeyframe = animationKeyframes[animationKeyframes.length - 1];
              const targetStyle = (targetElement as HTMLElement | SVGElement).style;
              if (targetStyle && resultKeyframe) {
                const persisted = applyPersistedKeyframeStyles(targetElement, targetStyle, resultKeyframe);
                restorePersistedStyles = persisted.restore;
                releasePersistedStyles = persisted.release;
              }
            }

            return { animation, isInfinite, restorePersistedStyles, releasePersistedStyles } as AnimationEntry;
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
  const callbackRef = React.useRef<() => void>(undefined);

  const realAnimateAtoms = useAnimateAtomsInSupportedEnvironment();

  React.useEffect(() => {
    if (count > 0) {
      callbackRef.current?.();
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
          callbackRef.current = onfinish;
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
