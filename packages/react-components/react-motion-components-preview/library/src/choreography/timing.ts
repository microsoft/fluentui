import type { AtomMotion } from '@fluentui/react-motion';
import type {
  ChoreographyItem,
  ChoreographyMotion,
  HoldMotion,
  MotionLayer,
  MotionTarget,
  ResolveChoreographyOptions,
  SequenceMotion,
  StaggerMotion,
} from './types';

export const DEFAULT_REDUCED_MOTION_DURATION = 1;
export const ROOT_TARGET = Symbol('ROOT_TARGET');

export type TargetKey = Element | typeof ROOT_TARGET;

export type TimelineSummary = {
  readonly hasEvent: boolean;
  /** Signed raw end in absolute choreography time (or `Infinity` when unbounded; `0` when `!hasEvent`). */
  readonly rawEnd: number;
};

export const EMPTY_SUMMARY: TimelineSummary = { hasEvent: false, rawEnd: 0 };

export type LoweredEntry = {
  atom: AtomMotion;
  readonly canonicalElement: TargetKey;
  readonly pseudoElement: string;
  readonly reducedPseudoElement: string;
  readonly startTime: number;
  readonly reducedStartTime: number;
  readonly rawEnd: number;
  readonly observableEnd: number;
  readonly baseReducedFill: FillMode | undefined;
};

export type LowerResult = {
  readonly entries: LoweredEntry[];
  readonly summary: TimelineSummary;
};

export function assertFiniteTiming(value: number, label: string): number {
  if (!Number.isFinite(value)) {
    throw new RangeError(`Choreography ${label} overflowed to a non-finite number.`);
  }
  return value;
}

export function assertValidStartInterval(startInterval: number): void {
  if (!Number.isFinite(startInterval) || startInterval < 0) {
    throw new RangeError('Stagger startInterval must be finite and nonnegative.');
  }
}

export function assertValidDelay(delay: number): void {
  if (!Number.isFinite(delay)) {
    throw new RangeError('Layer delay must be a finite number.');
  }
}

export function assertValidHoldDuration(duration: number): void {
  if (!Number.isFinite(duration) || duration < 0) {
    throw new RangeError('Hold duration must be finite and nonnegative.');
  }
}

export function assertValidGap(gap: number): void {
  if (!Number.isFinite(gap)) {
    throw new RangeError('Sequence gap must be a finite number.');
  }
}

function numericAtomDelay(delay: KeyframeEffectOptions['delay']): number {
  if (delay === undefined) {
    return 0;
  }
  if (typeof delay !== 'number' || !Number.isFinite(delay)) {
    throw new TypeError('Choreography requires finite numeric atom delays.');
  }
  return delay;
}

function numericAtomEndDelay(endDelay: KeyframeEffectOptions['endDelay']): number {
  if (endDelay === undefined) {
    return 0;
  }
  if (typeof endDelay !== 'number' || !Number.isFinite(endDelay)) {
    throw new TypeError('Choreography requires finite numeric atom endDelays.');
  }
  return endDelay;
}

function numericAtomDuration(duration: KeyframeEffectOptions['duration']): number {
  if (duration === undefined) {
    return 0;
  }
  if (typeof duration !== 'number' || !Number.isFinite(duration) || duration < 0) {
    throw new TypeError('Choreography requires finite nonnegative numeric atom durations.');
  }
  return duration;
}

function numericAtomIterations(iterations: KeyframeEffectOptions['iterations']): number {
  if (iterations === undefined) {
    return 1;
  }
  if (typeof iterations !== 'number' || Number.isNaN(iterations) || iterations < 0) {
    throw new TypeError('Choreography requires nonnegative numeric atom iterations.');
  }
  return iterations;
}

function activeSpan(duration: number, iterations: number): number {
  if (duration === 0 || iterations === 0) {
    return 0;
  }
  if (!Number.isFinite(iterations)) {
    return Number.POSITIVE_INFINITY;
  }
  return assertFiniteTiming(duration * iterations, 'active duration');
}

function parallelMax(a: TimelineSummary, b: TimelineSummary): TimelineSummary {
  if (!a.hasEvent) {
    return b;
  }
  if (!b.hasEvent) {
    return a;
  }
  if (!Number.isFinite(a.rawEnd) || !Number.isFinite(b.rawEnd)) {
    return { hasEvent: true, rawEnd: Number.POSITIVE_INFINITY };
  }
  return { hasEvent: true, rawEnd: Math.max(a.rawEnd, b.rawEnd) };
}

export function isHoldMotion(item: ChoreographyItem): item is HoldMotion {
  return 'kind' in item && item.kind === 'hold';
}

export function isMotionLayer(item: ChoreographyItem): item is MotionLayer {
  return 'kind' in item && item.kind === 'layer';
}

export function isSequenceMotion(item: ChoreographyItem): item is SequenceMotion {
  return 'kind' in item && item.kind === 'sequence';
}

export function isStaggerMotion(item: ChoreographyItem): item is StaggerMotion {
  return 'kind' in item && item.kind === 'stagger';
}

export function isElement(value: unknown): value is Element {
  return typeof value === 'object' && value !== null && 'querySelectorAll' in value;
}

function defaultResolveTarget(target: string, rootElement?: Element): Element[] {
  if (!rootElement) {
    throw new Error(`Cannot resolve string target "${target}" without a rootElement or custom resolveTarget.`);
  }

  // Fast path for direct children that works consistently across DOM and JSDOM implementations.
  if (target === ':scope > *') {
    return Array.from(rootElement.children);
  }

  return Array.from(rootElement.querySelectorAll(target));
}

/**
 * Resolves a single `MotionTarget` (concrete `Element` or string target) into zero or more DOM elements.
 *
 * @internal
 */
export function resolveTargetElements(target: MotionTarget, options: ResolveChoreographyOptions): Element[] {
  if (typeof target !== 'string') {
    return [target];
  }

  if (options.resolveTarget) {
    const matched = options.resolveTarget(target, options.rootElement);
    if (!matched) {
      return [];
    }
    if (!isElement(matched) && Symbol.iterator in Object(matched)) {
      return Array.from(matched as Iterable<Element>);
    }
    return [matched as Element];
  }

  return defaultResolveTarget(target, options.rootElement);
}

function applyAtomTiming(
  atom: AtomMotion,
  target: Element | undefined,
  origin: number,
  isChoreographed: boolean,
  rootElement: Element | undefined,
): LoweredEntry {
  const baseAtomDelay = numericAtomDelay(atom.delay);
  const atomDuration = numericAtomDuration(atom.duration);
  const endDelay = numericAtomEndDelay(atom.endDelay);
  const iterations = numericAtomIterations(atom.iterations);

  if (atom.reducedMotion !== undefined) {
    if (atom.reducedMotion.delay !== undefined) {
      numericAtomDelay(atom.reducedMotion.delay);
    }
    if (atom.reducedMotion.endDelay !== undefined) {
      numericAtomEndDelay(atom.reducedMotion.endDelay);
    }
    if (atom.reducedMotion.duration !== undefined) {
      numericAtomDuration(atom.reducedMotion.duration);
    }
    if (atom.reducedMotion.iterations !== undefined) {
      numericAtomIterations(atom.reducedMotion.iterations);
    }
  }

  const span = activeSpan(atomDuration, iterations);
  const totalDelay = assertFiniteTiming(origin + baseAtomDelay, 'atom start time');
  const rawEnd = Number.isFinite(span)
    ? assertFiniteTiming(totalDelay + span + endDelay, 'atom end time')
    : Number.POSITIVE_INFINITY;
  const observableEnd = Number.isFinite(rawEnd) ? Math.max(0, rawEnd) : Number.POSITIVE_INFINITY;

  const resolvedTarget = atom.target ?? target;
  const canonicalElement: TargetKey = resolvedTarget ?? rootElement ?? ROOT_TARGET;
  const shouldSetDelay = isChoreographed || origin !== 0 || atom.delay !== undefined;
  const effectiveNormalFill: FillMode | undefined =
    atom.fill !== undefined ? atom.fill : isChoreographed || totalDelay > 0 ? 'both' : undefined;

  const needsChoreographyReducedDelay = isChoreographed || origin > 0;
  const shouldClampReducedIterations = !Number.isFinite(iterations) && atom.reducedMotion?.iterations === undefined;
  const hasOwnReducedDelay =
    atom.reducedMotion !== undefined && Object.prototype.hasOwnProperty.call(atom.reducedMotion, 'delay');
  const reducedStartTime = hasOwnReducedDelay
    ? atom.reducedMotion!.delay !== undefined
      ? numericAtomDelay(atom.reducedMotion!.delay)
      : 0
    : needsChoreographyReducedDelay
    ? 0
    : totalDelay;

  let reducedMotion: AtomMotion['reducedMotion'];
  if (needsChoreographyReducedDelay || shouldClampReducedIterations) {
    // Prevent choreography delays and infinite loops from leaking into reduced motion while respecting overrides.
    const baseRm = atom.reducedMotion ?? { duration: DEFAULT_REDUCED_MOTION_DURATION };
    reducedMotion = {
      ...baseRm,
      ...(baseRm.keyframes !== undefined ? { keyframes: baseRm.keyframes.map(frame => ({ ...frame })) } : {}),
      ...(needsChoreographyReducedDelay ? { delay: atom.reducedMotion?.delay ?? 0 } : {}),
      ...(shouldClampReducedIterations ? { iterations: 1 } : {}),
    };
  } else if (atom.reducedMotion !== undefined) {
    reducedMotion = {
      ...atom.reducedMotion,
      ...(atom.reducedMotion.keyframes !== undefined
        ? { keyframes: atom.reducedMotion.keyframes.map(frame => ({ ...frame })) }
        : {}),
    };
  }

  const nextAtom: AtomMotion = {
    ...atom,
    keyframes: atom.keyframes.map(frame => ({ ...frame })),
    ...(resolvedTarget !== undefined ? { target: resolvedTarget } : {}),
    ...(shouldSetDelay ? { delay: totalDelay } : {}),
    ...(effectiveNormalFill !== undefined ? { fill: effectiveNormalFill } : {}),
    ...(reducedMotion !== undefined ? { reducedMotion } : {}),
  };

  // Match useAnimateAtoms object-spread override semantics for own `pseudoElement` and `fill` keys.
  const reducedPseudoElement =
    atom.reducedMotion !== undefined && Object.prototype.hasOwnProperty.call(atom.reducedMotion, 'pseudoElement')
      ? atom.reducedMotion.pseudoElement ?? ''
      : atom.pseudoElement ?? '';
  const hasOwnReducedFill =
    atom.reducedMotion !== undefined && Object.prototype.hasOwnProperty.call(atom.reducedMotion, 'fill');
  const baseReducedFill = hasOwnReducedFill ? atom.reducedMotion!.fill : effectiveNormalFill;

  return {
    atom: nextAtom,
    canonicalElement,
    pseudoElement: atom.pseudoElement ?? '',
    reducedPseudoElement,
    startTime: totalDelay,
    reducedStartTime,
    rawEnd,
    observableEnd,
    baseReducedFill,
  };
}

/**
 * Recursively lowers a `ChoreographyMotion` tree into flat `LoweredEntry` items and a canonical `TimelineSummary`.
 *
 * @internal
 */
export function lowerNode(
  node: ChoreographyMotion,
  origin: number,
  inheritedTarget: Element | undefined,
  isChoreographed: boolean,
  options: ResolveChoreographyOptions,
  deferredOriginError?: RangeError,
): LowerResult {
  if (Array.isArray(node)) {
    const entries: LoweredEntry[] = [];
    let summary = EMPTY_SUMMARY;

    for (const child of node) {
      const result = lowerNode(child, origin, inheritedTarget, isChoreographed, options, deferredOriginError);
      entries.push(...result.entries);
      summary = parallelMax(summary, result.summary);
    }

    return { entries, summary };
  }

  const item = node as ChoreographyItem;

  if (isHoldMotion(item)) {
    assertValidHoldDuration(item.duration);
    if (deferredOriginError !== undefined) {
      throw deferredOriginError;
    }
    const rawEnd = assertFiniteTiming(origin + item.duration, 'hold end time');
    return { entries: [], summary: { hasEvent: true, rawEnd } };
  }

  if (isSequenceMotion(item)) {
    const gap = item.gap ?? 0;
    assertValidGap(gap);

    const entries: LoweredEntry[] = [];
    let lastPresent = EMPTY_SUMMARY;
    let totalExtent = EMPTY_SUMMARY;

    for (let i = 0; i < item.children.length; i += 1) {
      let childOrigin = origin;
      let stepError = deferredOriginError;

      if (stepError === undefined && lastPresent.hasEvent) {
        if (!Number.isFinite(lastPresent.rawEnd)) {
          stepError = new RangeError('Cannot sequence additional steps after an infinite-duration motion.');
        } else {
          const resolvedEnd = Math.max(origin, lastPresent.rawEnd);
          const proposed = resolvedEnd + gap;
          if (!Number.isFinite(proposed)) {
            stepError = new RangeError('Choreography sequence step start time overflowed to a non-finite number.');
          } else if (proposed < origin) {
            stepError = new RangeError('Sequence gap cannot move a step start time before the sequence origin.');
          } else {
            childOrigin = proposed;
          }
        }
      }

      const result = lowerNode(item.children[i], childOrigin, inheritedTarget, true, options, stepError);
      entries.push(...result.entries);

      if (result.summary.hasEvent) {
        lastPresent = result.summary;
      }
      totalExtent = parallelMax(totalExtent, result.summary);
    }

    return { entries, summary: totalExtent };
  }

  if (isStaggerMotion(item)) {
    assertValidStartInterval(item.startInterval);

    const scopedOptions: ResolveChoreographyOptions =
      inheritedTarget !== undefined ? { ...options, rootElement: inheritedTarget } : options;

    // Expand all members into concrete target steps in logical order before assigning offsets.
    const steps: { element: Element; motion: ChoreographyMotion; layerDelay: number }[] = [];
    for (const member of item.members) {
      if (member.delay !== undefined) {
        assertValidDelay(member.delay);
      }
      const elements = resolveTargetElements(member.target, scopedOptions);
      for (const element of elements) {
        steps.push({
          element,
          motion: member.motion,
          layerDelay: member.delay ?? 0,
        });
      }
    }

    const entries: LoweredEntry[] = [];
    const isReversed = item.order === 'reverse';
    let summary = EMPTY_SUMMARY;

    for (let i = 0; i < steps.length; i += 1) {
      const step = steps[i];
      const rank = isReversed ? steps.length - 1 - i : i;
      const staggerOffset = assertFiniteTiming(rank * item.startInterval, 'stagger offset');
      const stepLocalOffset = assertFiniteTiming(step.layerDelay + staggerOffset, 'stagger step offset');
      const stepOrigin = assertFiniteTiming(origin + stepLocalOffset, 'stagger step start time');
      const result = lowerNode(step.motion, stepOrigin, step.element, true, options, deferredOriginError);
      entries.push(...result.entries);
      summary = parallelMax(summary, result.summary);
    }

    return { entries, summary };
  }

  if (isMotionLayer(item)) {
    if (item.delay !== undefined) {
      assertValidDelay(item.delay);
    }
    const layerDelay = item.delay ?? 0;
    const scopedOptions: ResolveChoreographyOptions =
      inheritedTarget !== undefined ? { ...options, rootElement: inheritedTarget } : options;
    const elements = resolveTargetElements(item.target, scopedOptions);
    if (elements.length === 0) {
      return { entries: [], summary: EMPTY_SUMMARY };
    }

    const entries: LoweredEntry[] = [];
    let summary = EMPTY_SUMMARY;
    const layerOrigin = assertFiniteTiming(origin + layerDelay, 'layer start time');
    const layerChoreographed = isChoreographed || layerDelay !== 0;

    for (const element of elements) {
      const result = lowerNode(item.motion, layerOrigin, element, layerChoreographed, options, deferredOriginError);
      entries.push(...result.entries);
      summary = parallelMax(summary, result.summary);
    }

    return { entries, summary };
  }

  if (deferredOriginError !== undefined) {
    throw deferredOriginError;
  }

  const entry = applyAtomTiming(item, inheritedTarget, origin, isChoreographed, options.rootElement);
  return { entries: [entry], summary: { hasEvent: true, rawEnd: entry.rawEnd } };
}
