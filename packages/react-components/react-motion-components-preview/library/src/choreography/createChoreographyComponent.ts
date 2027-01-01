import {
  createMotionComponent,
  createPresenceComponent,
  type AtomMotion,
  type MotionComponent,
  type MotionParam,
  type PresenceComponent,
  type PresenceDirection,
  type PresenceMotionFn,
} from '@fluentui/react-motion';
import { resolveChoreography } from './choreography';
import type {
  ChoreographyMotion,
  ChoreographyMotionFn,
  CreateChoreographyOptions,
  CreateChoreographyPresenceOptions,
  PresenceChoreographyMotion,
  PresenceChoreographyMotionFn,
} from './types';

function isUnboundedAtomDuration(
  duration: KeyframeEffectOptions['duration'],
  iterations: KeyframeEffectOptions['iterations'],
): boolean {
  const numericDuration = typeof duration === 'number' ? duration : 0;
  const numericIterations = typeof iterations === 'number' ? iterations : 1;
  return numericDuration > 0 && !Number.isFinite(numericIterations);
}

/**
 * Presence transitions call `Animation.finish()` on initial mount (when `appear` is false) and under
 * `MotionBehaviourProvider value="skip"`, and rely on `onfinish` to complete `unmountOnExit`.
 * WAAPI throws `InvalidStateError` when finishing an infinite-duration forward animation, so presence
 * choreography edges require finite active duration. Use `createChoreographyComponent`,
 * `createSequenceComponent`, or `createStaggerComponent` for looping one-way motions.
 */
function assertFinitePresenceEdge(atoms: readonly AtomMotion[], direction: PresenceDirection): void {
  for (const atom of atoms) {
    const reducedDuration = atom.reducedMotion?.duration ?? atom.duration;
    const reducedIterations = atom.reducedMotion?.iterations ?? atom.iterations;
    if (
      isUnboundedAtomDuration(atom.duration, atom.iterations) ||
      isUnboundedAtomDuration(reducedDuration, reducedIterations)
    ) {
      throw new RangeError(
        `Presence choreography "${direction}" edge must have finite duration; use a one-way motion component (createChoreographyComponent, createSequenceComponent, or createStaggerComponent) for infinite loops.`,
      );
    }
  }
}

/**
 * Creates a one-way motion component from a choreography POJO (`AtomMotion`, `MotionLayer`, `StaggerMotion`,
 * or an array combining them) or a dynamic function returning one.
 *
 * All targeted elements are animated under a single `AnimationHandle`, providing unified `onMotionStart`,
 * `onMotionFinish`, `onMotionCancel`, `imperativeRef`, and `replayKey` behavior without nested motion components.
 * Note that `replayKey` replays the mounted handle's existing target bindings; remount the component or use a
 * presence transition when matched descendants are added or removed.
 */
export function createChoreographyComponent<MotionParams extends Record<string, MotionParam> = {}>(
  value: ChoreographyMotion | ChoreographyMotionFn<MotionParams>,
  options?: CreateChoreographyOptions,
): MotionComponent<MotionParams> {
  return createMotionComponent<MotionParams>(params => {
    const choreography = typeof value === 'function' ? value(params) : value;
    return resolveChoreography(choreography, {
      rootElement: params.element,
      resolveTarget: options?.resolveTarget,
    });
  });
}

/**
 * Creates a bidirectional presence choreography component with directional parameter adapters for `.In` and `.Out`.
 */
export function createChoreographyPresenceComponent<
  MotionParams extends Record<string, MotionParam> = {},
  InParams extends Record<string, MotionParam> = MotionParams,
  OutParams extends Record<string, MotionParam> = MotionParams,
>(
  value: PresenceChoreographyMotionFn<MotionParams>,
  options: CreateChoreographyPresenceOptions<MotionParams, InParams, OutParams>,
): PresenceComponent<MotionParams, InParams, OutParams>;
/**
 * Creates a bidirectional presence motion component (with `.In` and `.Out` directional variants) from a
 * `PresenceChoreographyMotion` POJO (`{ enter, exit }`) or a dynamic function returning one.
 *
 * Each edge can mix root-element atoms, targeted `MotionLayer`s, and `StaggerMotion` groups in a single definition.
 * Both `enter` and `exit` edges must resolve to finite active durations so initial-mount `.finish()`,
 * `MotionBehaviourProvider value="skip"`, and `unmountOnExit` behave deterministically.
 */
export function createChoreographyPresenceComponent<MotionParams extends Record<string, MotionParam> = {}>(
  value: PresenceChoreographyMotion | PresenceChoreographyMotionFn<MotionParams>,
  options?: CreateChoreographyOptions & { readonly mapInParams?: never; readonly mapOutParams?: never },
): PresenceComponent<MotionParams>;
export function createChoreographyPresenceComponent<
  MotionParams extends Record<string, MotionParam> = {},
  InParams extends Record<string, MotionParam> = MotionParams,
  OutParams extends Record<string, MotionParam> = MotionParams,
>(
  value: PresenceChoreographyMotion | PresenceChoreographyMotionFn<MotionParams>,
  options?: CreateChoreographyPresenceOptions<MotionParams, InParams, OutParams>,
): PresenceComponent<MotionParams, InParams, OutParams> {
  const resolveTarget = options?.resolveTarget;
  const motionFn: PresenceMotionFn<MotionParams> = params => {
    const choreography = typeof value === 'function' ? value(params) : value;
    const resolveOptions = {
      rootElement: params.element,
      resolveTarget,
    };

    const enter = resolveChoreography(choreography.enter, resolveOptions);
    const exit = resolveChoreography(choreography.exit, resolveOptions);
    assertFinitePresenceEdge(enter, 'enter');
    assertFinitePresenceEdge(exit, 'exit');

    return { enter, exit };
  };

  if (options !== undefined && (options.mapInParams !== undefined || options.mapOutParams !== undefined)) {
    return createPresenceComponent<MotionParams, InParams, OutParams>(motionFn, options);
  }

  return createPresenceComponent<MotionParams>(motionFn) as unknown as PresenceComponent<
    MotionParams,
    InParams,
    OutParams
  >;
}
