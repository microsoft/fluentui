'use client';

import { useEventCallback, useFirstMount, useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import type { JSXElement } from '@fluentui/react-utilities';
import * as React from 'react';

import { PresenceGroupChildContext } from '../contexts/PresenceGroupChildContext';
import { useAnimateAtoms } from '../hooks/useAnimateAtoms';
import { useMotionImperativeRef } from '../hooks/useMotionImperativeRef';
import type { MotionImperativeState } from '../hooks/useMotionImperativeRef';
import { useMountedState } from '../hooks/useMountedState';
import { useIsReducedMotion } from '../hooks/useIsReducedMotion';
import { useChildElement } from '../utils/useChildElement';
import type {
  MotionParam,
  PresenceMotion,
  MotionImperativeRef,
  PresenceMotionFn,
  PresenceDirection,
  AnimationHandle,
} from '../types';
import { useMotionBehaviourContext } from '../contexts/MotionBehaviourContext';
import { stripUndefined } from '../utils/stripUndefined';
import type { MotionComponent } from './createMotionComponent';
import { createMotionComponent } from './createMotionComponent';

/**
 * A private symbol to store the motion definition on the component for variants.
 *
 * @internal
 */
export const PRESENCE_MOTION_DEFINITION = Symbol('PRESENCE_MOTION_DEFINITION');

/**
 * A private symbol to store the base motion function, accumulated variant defaults, and parameter options
 * so nested `createPresenceComponentVariant` calls compose flatly without stacking wrappers.
 *
 * @internal
 */
export const PRESENCE_COMPONENT_CONFIG = Symbol('PRESENCE_COMPONENT_CONFIG');

/**
 * Directional parameter adapters for function-based presence components.
 *
 * `mapInParams` / `mapOutParams` narrow and map `.In` / `.Out` runtime props into `MotionParams`
 * before merging with variant defaults. Each adapter is optional when its directional parameter type
 * is assignable to `MotionParams` and required otherwise. Own keys with `undefined` values in the
 * returned object are omitted so optional destructuring never masks variant defaults. Adapters should
 * act as pure mappers and not supply default values (defaults belong in the motion function or variant params).
 *
 * For directional prop narrowing on `.In` / `.Out`, annotate the `PresenceMotionFn<MotionParams>` and
 * omit explicit type arguments on `createPresenceComponent(fn, options)` so TypeScript infers
 * `MotionParams`, `InParams`, and `OutParams`, or pass all explicit directional type arguments
 * (`createPresenceComponent<MotionParams, InParams, OutParams>(...)`). Supplying only `<MotionParams>`
 * causes TypeScript to default `InParams` and `OutParams` to `MotionParams` instead of inferring them
 * from the adapters.
 */
export type PresenceComponentOptions<
  MotionParams extends Record<string, MotionParam>,
  InParams extends Record<string, MotionParam> = MotionParams,
  OutParams extends Record<string, MotionParam> = MotionParams,
> = ([InParams] extends [MotionParams]
  ? {
      /** Maps `.In` runtime parameters into `MotionParams` before merging with variant defaults. */
      mapInParams?: (params: InParams) => MotionParams;
    }
  : {
      /** Maps `.In` runtime parameters into `MotionParams` before merging with variant defaults. */
      mapInParams: (params: InParams) => MotionParams;
    }) &
  ([OutParams] extends [MotionParams]
    ? {
        /** Maps `.Out` runtime parameters into `MotionParams` before merging with variant defaults. */
        mapOutParams?: (params: OutParams) => MotionParams;
      }
    : {
        /** Maps `.Out` runtime parameters into `MotionParams` before merging with variant defaults. */
        mapOutParams: (params: OutParams) => MotionParams;
      });

/**
 * @internal
 */
export type PresenceComponentConfig<
  MotionParams extends Record<string, MotionParam>,
  InParams extends Record<string, MotionParam> = MotionParams,
  OutParams extends Record<string, MotionParam> = MotionParams,
> = {
  baseFn: PresenceMotionFn<MotionParams>;
  defaults: Partial<MotionParams>;
  options?: PresenceComponentOptions<MotionParams, InParams, OutParams>;
};

export type PresenceComponentProps = {
  /**
   * By default, the child component won't execute the "enter" motion when it initially mounts, regardless of the value
   * of "visible". If you desire this behavior, ensure both "appear" and "visible" are set to "true".
   */
  appear?: boolean;

  /** A React element that will be cloned and will have motion effects applied to it. */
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
  onMotionFinish?: (ev: null, data: { direction: PresenceDirection }) => void;

  /**
   * Callback that is called when the whole motion is cancelled. When a motion is cancelled it does not
   * emit a finish event but a specific cancel event
   *
   * A motion definition can contain multiple animations and therefore multiple "finish" events. The callback is
   * triggered once all animations have finished with "null" instead of an event object to avoid ambiguity.
   */
  // eslint-disable-next-line @nx/workspace-consistent-callback-type -- EventHandler<T> does not support "null"
  onMotionCancel?: (ev: null, data: { direction: PresenceDirection }) => void;

  /**
   * Callback that is called when the whole motion starts.
   *
   * A motion definition can contain multiple animations and therefore multiple "start" events. The callback is
   * triggered when the first animation is started. There is no official "start" event with the Web Animations API.
   * so the callback is triggered with "null".
   */
  // eslint-disable-next-line @nx/workspace-consistent-callback-type -- EventHandler<T> does not support "null"
  onMotionStart?: (ev: null, data: { direction: PresenceDirection }) => void;

  /** Defines whether a component is visible; triggers the "enter" or "exit" motions. */
  visible?: boolean;

  /**
   * By default, the child component remains mounted after it reaches the "finished" state. Set "unmountOnExit" if
   * you prefer to unmount the component after it finishes exiting.
   */
  unmountOnExit?: boolean;
};

export type PresenceComponent<
  MotionParams extends Record<string, MotionParam> = {},
  InParams extends Record<string, MotionParam> = MotionParams,
  OutParams extends Record<string, MotionParam> = MotionParams,
> = React.FC<PresenceComponentProps & MotionParams> & {
  (props: PresenceComponentProps & MotionParams): JSXElement | null;
  [PRESENCE_MOTION_DEFINITION]: PresenceMotionFn<MotionParams>;
  In: MotionComponent<InParams>;
  Out: MotionComponent<OutParams>;
};

const INTERRUPTABLE_MOTION_SYMBOL = Symbol.for('interruptablePresence');

export function createPresenceComponent<MotionParams extends Record<string, MotionParam> = {}>(
  value: PresenceMotion | PresenceMotionFn<MotionParams>,
): PresenceComponent<MotionParams>;
/**
 * Creates a presence component with directional parameter adapters for `.In` and `.Out`.
 *
 * To preserve directional type inference for `.In` and `.Out`, type the motion function directly
 * (`const fn: PresenceMotionFn<MotionParams> = ...`) and omit explicit type arguments on this call,
 * or pass all three type arguments (`<MotionParams, InParams, OutParams>`). Passing only
 * `<MotionParams>` defaults `InParams` and `OutParams` to `MotionParams`.
 */
export function createPresenceComponent<
  MotionParams extends Record<string, MotionParam> = {},
  InParams extends Record<string, MotionParam> = MotionParams,
  OutParams extends Record<string, MotionParam> = MotionParams,
>(
  value: PresenceMotionFn<MotionParams>,
  options: PresenceComponentOptions<MotionParams, InParams, OutParams>,
): PresenceComponent<MotionParams, InParams, OutParams>;
export function createPresenceComponent<MotionParams extends Record<string, MotionParam> = {}>(
  value: PresenceMotionFn<MotionParams>,
  options: PresenceComponentOptions<MotionParams> | undefined,
): PresenceComponent<MotionParams>;
export function createPresenceComponent<
  MotionParams extends Record<string, MotionParam> = {},
  InParams extends Record<string, MotionParam> = MotionParams,
  OutParams extends Record<string, MotionParam> = MotionParams,
>(
  value: PresenceMotion | PresenceMotionFn<MotionParams>,
  options?: PresenceComponentOptions<MotionParams, InParams, OutParams>,
): PresenceComponent<MotionParams, InParams, OutParams> {
  const mapInParams = options?.mapInParams;
  const mapOutParams = options?.mapOutParams;
  const snapshotOptions =
    options !== undefined
      ? ({ mapInParams, mapOutParams } as PresenceComponentOptions<MotionParams, InParams, OutParams>)
      : undefined;

  const resolvedFn: PresenceMotionFn<MotionParams> | undefined =
    typeof value === 'function'
      ? snapshotOptions !== undefined
        ? ({ element, ...params }) =>
            value({
              ...stripUndefined<MotionParams>(params as unknown as Partial<MotionParams>),
              element,
            } as { element: HTMLElement } & MotionParams)
        : value
      : undefined;

  const component = Object.assign(
    (props: PresenceComponentProps & MotionParams) => {
      const itemContext = React.useContext(PresenceGroupChildContext);
      const merged = { ...itemContext, ...props };
      const skipMotions = useMotionBehaviourContext() === 'skip';

      const {
        appear,
        children,
        imperativeRef,
        onExit,
        onMotionFinish,
        onMotionStart,
        onMotionCancel,
        visible,
        unmountOnExit,
        ..._rest
      } = merged;
      const params = _rest as Exclude<typeof merged, PresenceComponentProps | typeof itemContext>;

      const [mounted, setMounted] = useMountedState(visible, unmountOnExit);
      const [child, childRef] = useChildElement(children, mounted);

      const imperativeStateRef = React.useRef<MotionImperativeState>({});
      const handleRef = useMotionImperativeRef(imperativeRef, imperativeStateRef, skipMotions);
      const lastRunWasSkippedRef = React.useRef(skipMotions);
      const optionsRef = React.useRef<{ appear?: boolean; params: MotionParams; skipMotions: boolean }>({
        appear,
        params,
        skipMotions,
      });

      const animateAtoms = useAnimateAtoms();
      const isFirstMount = useFirstMount();
      const isReducedMotion = useIsReducedMotion();

      const handleMotionStart = useEventCallback((direction: PresenceDirection) => {
        onMotionStart?.(null, { direction });
      });
      const handleMotionFinish = useEventCallback((direction: PresenceDirection) => {
        onMotionFinish?.(null, { direction });

        if (direction === 'exit' && unmountOnExit) {
          setMounted(false);
          onExit?.();
        }
      });

      const handleMotionCancel = useEventCallback((direction: PresenceDirection) => {
        onMotionCancel?.(null, { direction });
      });

      useIsomorphicLayoutEffect(() => {
        // Heads up!
        // We store the params in a ref to avoid re-rendering the component when the params change.
        optionsRef.current = { appear, params, skipMotions };
      });

      useIsomorphicLayoutEffect(
        () => {
          const element = childRef.current;

          if (!element) {
            return;
          }

          let handle: AnimationHandle | undefined;

          function cleanup() {
            if (!handle) {
              return;
            }

            // Heads up!
            //
            // If the animation is interruptible & is running, we don't want to cancel it as it will be reversed in
            // the next effect.
            if (IS_EXPERIMENTAL_INTERRUPTIBLE_MOTION && handle.isRunning()) {
              return;
            }

            handle.cancel();
            handleRef.current = undefined;
            imperativeStateRef.current = {};
          }

          const presenceMotion = resolvedFn
            ? resolvedFn({ element, ...optionsRef.current.params })
            : (value as PresenceMotion);
          const IS_EXPERIMENTAL_INTERRUPTIBLE_MOTION = (
            presenceMotion as PresenceMotion & { [INTERRUPTABLE_MOTION_SYMBOL]?: boolean }
          )[INTERRUPTABLE_MOTION_SYMBOL];

          if (IS_EXPERIMENTAL_INTERRUPTIBLE_MOTION) {
            handle = handleRef.current;

            if (handle && handle.isRunning()) {
              handle.reverse();
              if (
                imperativeStateRef.current.playbackRate !== undefined &&
                imperativeStateRef.current.playbackRate !== 0
              ) {
                imperativeStateRef.current.playbackRate = -imperativeStateRef.current.playbackRate;
              }

              return cleanup;
            }
          }

          const atoms = visible ? presenceMotion.enter : presenceMotion.exit;
          const direction: PresenceDirection = visible ? 'enter' : 'exit';

          // Heads up!
          // Initial styles are applied when the component is mounted for the first time and "appear" is set to "false" (otherwise animations are triggered)
          const applyInitialStyles = !optionsRef.current.appear && isFirstMount;
          const skipAnimationByConfig = optionsRef.current.skipMotions;

          if (!applyInitialStyles) {
            handleMotionStart(direction);
          }

          handle = animateAtoms(element, atoms, { isReducedMotion: isReducedMotion() });

          if (applyInitialStyles) {
            // Heads up!
            // .finish() is used in this case to skip animation and apply animation styles immediately
            handle.finish();

            return cleanup;
          }

          handleRef.current = handle;
          lastRunWasSkippedRef.current = skipAnimationByConfig;
          handle.setMotionEndCallbacks(
            () => handleMotionFinish(direction),
            () => handleMotionCancel(direction),
          );

          if (skipAnimationByConfig) {
            handle.finish();
          }

          return cleanup;
        },
        // Excluding `isFirstMount` from deps to prevent re-triggering the animation on subsequent renders
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [
          animateAtoms,
          childRef,
          handleRef,
          isReducedMotion,
          handleMotionFinish,
          handleMotionStart,
          handleMotionCancel,
          visible,
        ],
      );

      useIsomorphicLayoutEffect(() => {
        if (skipMotions) {
          if (!lastRunWasSkippedRef.current) {
            lastRunWasSkippedRef.current = true;
            handleRef.current?.finish();
          }
        } else {
          lastRunWasSkippedRef.current = false;
        }
      }, [handleRef, skipMotions]);

      React.useEffect(() => {
        // Heads up!
        //
        // Dispose the handle when unmounting the component to clean up retained references. Doing it in a separate
        // effect to ensure that the component is unmounted.

        if (unmountOnExit && !mounted) {
          handleRef.current?.dispose();
        }
      }, [handleRef, unmountOnExit, mounted]);

      if (mounted) {
        return child;
      }

      return null;
    },
    {
      // Heads up!
      // Always normalize it to a function to simplify types
      [PRESENCE_MOTION_DEFINITION]: resolvedFn ?? (() => value as PresenceMotion),
    },
    {
      // Wrap `enter` in its own motion component as a static method, e.g. <Fade.In>
      In: createMotionComponent<InParams>(
        // If we have a motion function, wrap it to adapt/forward the runtime params and pick `enter`.
        // Otherwise, pass the `enter` motion object directly.
        resolvedFn
          ? mapInParams
            ? ({ element, ...inParams }) =>
                resolvedFn({
                  ...mapInParams(inParams as unknown as InParams),
                  element,
                } as { element: HTMLElement } & MotionParams).enter
            : (...args) => resolvedFn(...(args as unknown as Parameters<PresenceMotionFn<MotionParams>>)).enter
          : (value as PresenceMotion).enter,
      ),

      // Wrap `exit` in its own motion component as a static method, e.g. <Fade.Out>
      Out: createMotionComponent<OutParams>(
        // If we have a motion function, wrap it to adapt/forward the runtime params and pick `exit`.
        // Otherwise, pass the `exit` motion object directly.
        resolvedFn
          ? mapOutParams
            ? ({ element, ...outParams }) =>
                resolvedFn({
                  ...mapOutParams(outParams as unknown as OutParams),
                  element,
                } as { element: HTMLElement } & MotionParams).exit
            : (...args) => resolvedFn(...(args as unknown as Parameters<PresenceMotionFn<MotionParams>>)).exit
          : (value as PresenceMotion).exit,
      ),
    },
  );

  if (typeof value === 'function' && snapshotOptions !== undefined) {
    (
      component as PresenceComponent<MotionParams, InParams, OutParams> & {
        [PRESENCE_COMPONENT_CONFIG]?: PresenceComponentConfig<MotionParams, InParams, OutParams>;
      }
    )[PRESENCE_COMPONENT_CONFIG] = {
      baseFn: value,
      defaults: {},
      options: snapshotOptions,
    };
  }

  return component;
}
