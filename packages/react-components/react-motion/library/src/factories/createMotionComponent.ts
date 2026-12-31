'use client';

import type { JSXElement } from '@fluentui/react-utilities';
import { useEventCallback, useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import * as React from 'react';

import { hasInfiniteAtomInMode, useAnimateAtoms } from '../hooks/useAnimateAtoms';
import { useMotionImperativeRef } from '../hooks/useMotionImperativeRef';
import type { MotionImperativeState } from '../hooks/useMotionImperativeRef';
import { useIsReducedMotion } from '../hooks/useIsReducedMotion';
import { useChildElement } from '../utils/useChildElement';
import type { AtomMotion, AtomMotionFn, MotionParam, MotionImperativeRef } from '../types';
import { useMotionBehaviourContext } from '../contexts/MotionBehaviourContext';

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
    const skipMotions = useMotionBehaviourContext() === 'skip';
    const optionsRef = React.useRef<{
      skipMotions: boolean;
      params: MotionParams;
      replayKey: MotionComponentProps['replayKey'];
    }>({
      skipMotions,
      params,
      replayKey,
    });
    const isSkipped = React.useCallback(() => skipMotions, [skipMotions]);
    const handleRef = useMotionImperativeRef(imperativeRef, imperativeStateRef, isSkipped);

    const loopingVariantsRef = React.useRef<{ normal: boolean; reduced: boolean }>({
      normal: false,
      reduced: false,
    });
    const appliedReducedMotionRef = React.useRef<boolean | undefined>(undefined);
    const activeCycleIdRef = React.useRef(0);
    const lastRunWasSkippedRef = React.useRef(skipMotions);
    const appliedReplayKeyRef = React.useRef<MotionComponentProps['replayKey']>(replayKey);
    const [reconfigureEpoch, setReconfigureEpoch] = React.useState(0);

    useIsomorphicLayoutEffect(() => {
      // Heads up!
      // We store the params in a ref to avoid re-rendering the component when the params change.
      // This runs before `useIsReducedMotion` so same-commit updates to `skipMotions` or `replayKey`
      // are visible to the preference change callback.
      optionsRef.current = { skipMotions, params, replayKey };
    });

    const animateAtoms = useAnimateAtoms();
    const isReducedMotion = useIsReducedMotion(() => {
      // Skip scheduling an extra reconfigure commit when `replayKey` already changed in this commit;
      // the playback effect will run in this same commit and read the updated `isReducedMotion()`.
      if (
        (loopingVariantsRef.current.normal || loopingVariantsRef.current.reduced) &&
        !optionsRef.current.skipMotions &&
        Object.is(optionsRef.current.replayKey, appliedReplayKeyRef.current)
      ) {
        setReconfigureEpoch(epoch => epoch + 1);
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

    useIsomorphicLayoutEffect(() => {
      appliedReplayKeyRef.current = replayKey;

      const element = childRef.current;

      if (element) {
        const cycleId = ++activeCycleIdRef.current;
        const atoms = typeof value === 'function' ? value({ element, ...optionsRef.current.params }) : value;
        const currentReducedMotion = isReducedMotion();
        appliedReducedMotionRef.current = currentReducedMotion;
        loopingVariantsRef.current = {
          normal: hasInfiniteAtomInMode(atoms, false),
          reduced: hasInfiniteAtomInMode(atoms, true),
        };

        const handle = animateAtoms(element, atoms, { isReducedMotion: currentReducedMotion });
        handleRef.current = handle;

        const isCurrentSkip = optionsRef.current.skipMotions;
        lastRunWasSkippedRef.current = isCurrentSkip;

        onMotionStart();
        handle.setMotionEndCallbacks(
          () => {
            if (activeCycleIdRef.current === cycleId) {
              onMotionFinish();
            }
          },
          () => {
            if (activeCycleIdRef.current === cycleId) {
              onMotionCancel();
            }
          },
        );

        if (isCurrentSkip) {
          handle.finish();
        } else {
          if (imperativeStateRef.current.playbackRate !== undefined) {
            if (imperativeStateRef.current.playbackRate < 0) {
              handle.seekToEnd?.();
            }
            handle.playbackRate = imperativeStateRef.current.playbackRate;
          }
          if (imperativeStateRef.current.playState === 'paused') {
            handle.pause();
          }
        }

        return () => {
          handle.cancel();
          handle.dispose();
        };
      }
    }, [
      animateAtoms,
      childRef,
      handleRef,
      isReducedMotion,
      onMotionStart,
      onMotionFinish,
      onMotionCancel,
      replayKey,
      reconfigureEpoch,
    ]);

    useIsomorphicLayoutEffect(() => {
      if (skipMotions) {
        if (!lastRunWasSkippedRef.current) {
          lastRunWasSkippedRef.current = true;
          handleRef.current?.finish();
        }
      } else if (lastRunWasSkippedRef.current) {
        lastRunWasSkippedRef.current = false;
        const currentReducedMotion = isReducedMotion();
        const hasAnyLoopingVariant = loopingVariantsRef.current.normal || loopingVariantsRef.current.reduced;
        const isCurrentVariantInfinite = currentReducedMotion
          ? loopingVariantsRef.current.reduced
          : loopingVariantsRef.current.normal;
        const preferenceChangedWhileSkipped =
          hasAnyLoopingVariant &&
          appliedReducedMotionRef.current !== undefined &&
          appliedReducedMotionRef.current !== currentReducedMotion;
        if (isCurrentVariantInfinite || preferenceChangedWhileSkipped) {
          setReconfigureEpoch(epoch => epoch + 1);
        }
      }
    }, [handleRef, isReducedMotion, skipMotions]);

    return child;
  };

  return Object.assign(Atom, {
    // Heads up!
    // Always normalize it to a function to simplify types
    [MOTION_DEFINITION]: typeof value === 'function' ? value : () => value,
  });
}
