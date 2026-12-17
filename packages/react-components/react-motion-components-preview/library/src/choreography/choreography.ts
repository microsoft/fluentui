import type { AtomMotion } from '@fluentui/react-motion';
import type {
  ChoreographyItem,
  ChoreographyMotion,
  HoldMotion,
  MotionLayer,
  MotionLayerOptions,
  MotionTarget,
  ResolveChoreographyOptions,
  SequenceMotion,
  SequenceOptions,
  StaggerMotion,
  StaggerOptions,
} from './types';

const DEFAULT_REDUCED_MOTION_DURATION = 1;
const ROOT_TARGET = Symbol('ROOT_TARGET');
const NON_STYLE_KEYFRAME_KEYS = new Set(['offset', 'easing', 'composite']);

type TargetKey = Element | typeof ROOT_TARGET;

type TimelineSummary = {
  readonly hasEvent: boolean;
  /** Signed raw end in absolute choreography time (or `Infinity` when unbounded; `0` when `!hasEvent`). */
  readonly rawEnd: number;
};

const EMPTY_SUMMARY: TimelineSummary = { hasEvent: false, rawEnd: 0 };

type LoweredEntry = {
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

type LowerResult = {
  readonly entries: LoweredEntry[];
  readonly summary: TimelineSummary;
};

function assertFiniteTiming(value: number, label: string): number {
  if (!Number.isFinite(value)) {
    throw new RangeError(`Choreography ${label} overflowed to a non-finite number.`);
  }
  return value;
}

function assertValidStartInterval(startInterval: number): void {
  if (!Number.isFinite(startInterval) || startInterval < 0) {
    throw new RangeError('Stagger startInterval must be finite and nonnegative.');
  }
}

function assertValidDelay(delay: number): void {
  if (!Number.isFinite(delay)) {
    throw new RangeError('Layer delay must be a finite number.');
  }
}

function assertValidHoldDuration(duration: number): void {
  if (!Number.isFinite(duration) || duration < 0) {
    throw new RangeError('Hold duration must be finite and nonnegative.');
  }
}

function assertValidGap(gap: number): void {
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

function isHoldMotion(item: ChoreographyItem): item is HoldMotion {
  return 'kind' in item && item.kind === 'hold';
}

function isMotionLayer(item: ChoreographyItem): item is MotionLayer {
  return 'kind' in item && item.kind === 'layer';
}

function isSequenceMotion(item: ChoreographyItem): item is SequenceMotion {
  return 'kind' in item && item.kind === 'sequence';
}

function isStaggerMotion(item: ChoreographyItem): item is StaggerMotion {
  return 'kind' in item && item.kind === 'stagger';
}

function isElement(value: unknown): value is Element {
  return typeof value === 'object' && value !== null && 'querySelectorAll' in value;
}

function cloneAtom(atom: AtomMotion): AtomMotion {
  return {
    ...atom,
    keyframes: atom.keyframes.map(frame => ({ ...frame })),
    ...(atom.reducedMotion !== undefined
      ? {
          reducedMotion: {
            ...atom.reducedMotion,
            ...(atom.reducedMotion.keyframes !== undefined
              ? { keyframes: atom.reducedMotion.keyframes.map(frame => ({ ...frame })) }
              : {}),
          },
        }
      : {}),
  };
}

function cloneMotion(motion: ChoreographyMotion): ChoreographyMotion {
  if (Array.isArray(motion)) {
    return motion.map(cloneMotion);
  }
  const item = motion as ChoreographyItem;
  if (isHoldMotion(item)) {
    return { ...item };
  }
  if (isSequenceMotion(item)) {
    return {
      ...item,
      children: item.children.map(cloneMotion),
    };
  }
  if (isMotionLayer(item)) {
    return {
      ...item,
      motion: cloneMotion(item.motion),
    };
  }
  if (isStaggerMotion(item)) {
    return {
      ...item,
      members: item.members.map(member => ({
        ...member,
        motion: cloneMotion(member.motion),
      })),
    };
  }
  return cloneAtom(item);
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

function animatedPropertiesOfKeyframes(keyframes: readonly Keyframe[]): string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const frame of keyframes) {
    for (const key of Object.keys(frame)) {
      if (!NON_STYLE_KEYFRAME_KEYS.has(key) && frame[key] !== undefined && !seen.has(key)) {
        seen.add(key);
        ordered.push(key);
      }
    }
  }
  return ordered;
}

function computeWaapiOffsets(keyframes: readonly Keyframe[]): number[] {
  const len = keyframes.length;
  const offsets: (number | null)[] = keyframes.map(frame => (typeof frame.offset === 'number' ? frame.offset : null));
  if (len === 0) {
    return [];
  }
  if (len === 1) {
    return [offsets[0] ?? 1];
  }
  if (offsets[len - 1] === null) {
    offsets[len - 1] = 1;
  }
  if (offsets[0] === null) {
    offsets[0] = 0;
  }

  let prevIndex = 0;
  for (let i = 1; i < len; i += 1) {
    if (offsets[i] !== null) {
      const startOffset = offsets[prevIndex]!;
      const endOffset = offsets[i]!;
      const steps = i - prevIndex;
      for (let k = 1; k < steps; k += 1) {
        offsets[prevIndex + k] = startOffset + ((endOffset - startOffset) * k) / steps;
      }
      prevIndex = i;
    }
  }

  return offsets as number[];
}

function projectKeyframes(keyframes: readonly Keyframe[], allowedProps: ReadonlySet<string>): Keyframe[] {
  const hasAllowedProp = keyframes.map(frame => {
    for (const key of Object.keys(frame)) {
      if (allowedProps.has(key) && frame[key] !== undefined) {
        return true;
      }
    }
    return false;
  });

  const anyDropped = hasAllowedProp.some(keep => !keep);
  const computedOffsets = anyDropped ? computeWaapiOffsets(keyframes) : undefined;
  const projected: Keyframe[] = [];

  for (let i = 0; i < keyframes.length; i += 1) {
    if (!hasAllowedProp[i]) {
      continue;
    }
    const frame = keyframes[i];
    const nextFrame: Keyframe = {};
    if (frame.offset !== undefined && frame.offset !== null) {
      nextFrame.offset = frame.offset;
    } else if (computedOffsets !== undefined) {
      nextFrame.offset = computedOffsets[i];
    } else if (frame.offset === null) {
      nextFrame.offset = null;
    }
    if (frame.easing !== undefined) {
      nextFrame.easing = frame.easing;
    }
    if (frame.composite !== undefined) {
      nextFrame.composite = frame.composite;
    }
    for (const key of Object.keys(frame)) {
      if (allowedProps.has(key) && frame[key] !== undefined) {
        nextFrame[key] = frame[key];
      }
    }
    projected.push(nextFrame);
  }

  return projected;
}

function withoutBackwardFill(fill: FillMode | undefined): FillMode | undefined {
  if (fill === 'both') {
    return 'forwards';
  }
  if (fill === 'backwards') {
    return 'none';
  }
  return fill;
}

function getSeenPropertyMap(
  table: Map<TargetKey, Map<string, Map<string, number>>>,
  targetKey: TargetKey,
  pseudoElement: string,
): Map<string, number> {
  let byPseudo = table.get(targetKey);
  if (!byPseudo) {
    byPseudo = new Map<string, Map<string, number>>();
    table.set(targetKey, byPseudo);
  }
  let byProp = byPseudo.get(pseudoElement);
  if (!byProp) {
    byProp = new Map<string, number>();
    byPseudo.set(pseudoElement, byProp);
  }
  return byProp;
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
  const reducedStartTime =
    atom.reducedMotion?.delay !== undefined
      ? numericAtomDelay(atom.reducedMotion.delay)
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

  return {
    atom: nextAtom,
    canonicalElement,
    pseudoElement: atom.pseudoElement ?? '',
    reducedPseudoElement: atom.reducedMotion?.pseudoElement ?? atom.pseudoElement ?? '',
    startTime: totalDelay,
    reducedStartTime,
    rawEnd,
    observableEnd,
    baseReducedFill: atom.reducedMotion?.fill ?? effectiveNormalFill,
  };
}

function lowerNode(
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

/**
 * Creates a canonical `HoldMotion` POJO representing an explicit pause/dwell in milliseconds within a sequence.
 */
export function hold(duration: number): HoldMotion {
  assertValidHoldDuration(duration);
  return {
    kind: 'hold',
    duration,
  };
}

/**
 * Creates a canonical `SequenceMotion` POJO that plays ordered choreography children one after another.
 *
 * Pass `options.gap` for a fixed pause (`> 0`) or overlap (`< 0`) between adjacent children.
 */
export function sequence(children: readonly ChoreographyMotion[], options?: SequenceOptions): SequenceMotion {
  if (options?.gap !== undefined) {
    assertValidGap(options.gap);
  }

  return {
    kind: 'sequence',
    ...(options?.gap !== undefined ? { gap: options.gap } : {}),
    children: [...children],
  };
}

/**
 * Creates a canonical `MotionLayer` POJO binding a target (DOM element or selector/ID) to a choreography motion.
 */
export function layer(target: MotionTarget, motion: ChoreographyMotion, options?: MotionLayerOptions): MotionLayer {
  if (options?.delay !== undefined) {
    assertValidDelay(options.delay);
  }

  return {
    kind: 'layer',
    target,
    motion: Array.isArray(motion) ? [...motion] : motion,
    ...(options?.delay !== undefined ? { delay: options.delay } : {}),
  };
}

/**
 * Creates one `MotionLayer` per target in input order without mutating `motion` or adding stagger timing.
 */
export function cloneMotionToTargets(
  targets: readonly MotionTarget[],
  motion: ChoreographyMotion,
  options?: MotionLayerOptions,
): MotionLayer[] {
  if (options?.delay !== undefined) {
    assertValidDelay(options.delay);
  }

  return targets.map(target => layer(target, cloneMotion(motion), options));
}

/**
 * Creates a canonical `StaggerMotion` POJO retaining ordered layer participants and their additive start-to-start interval.
 */
export function stagger(members: readonly MotionLayer[], options: StaggerOptions): StaggerMotion {
  assertValidStartInterval(options.startInterval);

  return {
    kind: 'stagger',
    startInterval: options.startInterval,
    ...(options.order !== undefined ? { order: options.order } : {}),
    members: [...members],
  };
}

function normalizeNormalFills(orderedEntries: readonly LoweredEntry[]): LoweredEntry[] {
  const seenNormal = new Map<TargetKey, Map<string, Map<string, number>>>();
  const normalized: LoweredEntry[] = [];

  for (const entry of orderedEntries) {
    const props = animatedPropertiesOfKeyframes(entry.atom.keyframes);
    if (props.length === 0) {
      normalized.push(entry);
      continue;
    }

    const seenProps = getSeenPropertyMap(seenNormal, entry.canonicalElement, entry.pseudoElement);
    const repeated = new Set<string>();
    const fresh = new Set<string>();

    for (const prop of props) {
      const earliest = seenProps.get(prop);
      if (earliest !== undefined && earliest < entry.startTime) {
        repeated.add(prop);
      } else {
        fresh.add(prop);
      }
      if (earliest === undefined || entry.startTime < earliest) {
        seenProps.set(prop, entry.startTime);
      }
    }

    if (entry.startTime <= 0 || repeated.size === 0) {
      normalized.push(entry);
      continue;
    }

    const strippedFill = withoutBackwardFill(entry.atom.fill);
    if (strippedFill === entry.atom.fill) {
      normalized.push(entry);
      continue;
    }

    if (fresh.size === 0) {
      normalized.push({
        ...entry,
        atom: {
          ...entry.atom,
          fill: strippedFill,
        },
      });
      continue;
    }

    // Split mixed atom into repeated-property atom (backwards fill stripped) and fresh-property atom (fill preserved).
    const repeatedAtom: AtomMotion = {
      ...entry.atom,
      keyframes: projectKeyframes(entry.atom.keyframes, repeated),
      fill: strippedFill,
    };
    const freshAtom: AtomMotion = {
      ...entry.atom,
      keyframes: projectKeyframes(entry.atom.keyframes, fresh),
      ...(entry.atom.reducedMotion?.keyframes !== undefined
        ? {
            reducedMotion: {
              ...entry.atom.reducedMotion,
              keyframes: [],
            },
          }
        : {}),
    };

    normalized.push({ ...entry, atom: repeatedAtom });
    normalized.push({ ...entry, atom: freshAtom });
  }

  return normalized;
}

function buildEffectiveReducedOptions(atom: AtomMotion): NonNullable<AtomMotion['reducedMotion']> {
  const { keyframes, reducedMotion, target: _t, ...normalOptions } = atom;
  return {
    ...normalOptions,
    keyframes,
    ...(reducedMotion ?? { duration: DEFAULT_REDUCED_MOTION_DURATION }),
  };
}

function createNoopReducedMotion(atom: AtomMotion): NonNullable<AtomMotion['reducedMotion']> {
  return {
    keyframes: [],
    duration: 0,
    delay: 0,
    ...(atom.endDelay !== undefined ? { endDelay: 0 } : {}),
    iterations: 1,
    fill: 'none',
  };
}

function createReducedOnlyCompanion(
  target: AtomMotion['target'],
  reducedMotion: NonNullable<AtomMotion['reducedMotion']>,
): AtomMotion {
  return {
    ...(target !== undefined ? { target } : {}),
    keyframes: [],
    duration: 0,
    delay: 0,
    iterations: 1,
    fill: 'none',
    reducedMotion,
  };
}

function getInvertedPropertySet(
  invertedByTarget: Map<TargetKey, Map<string, Set<string>>>,
  canonicalElement: TargetKey,
  pseudoElement: string,
): Set<string> {
  let byPseudo = invertedByTarget.get(canonicalElement);
  if (byPseudo === undefined) {
    byPseudo = new Map<string, Set<string>>();
    invertedByTarget.set(canonicalElement, byPseudo);
  }
  let props = byPseudo.get(pseudoElement);
  if (props === undefined) {
    props = new Set<string>();
    byPseudo.set(pseudoElement, props);
  }
  return props;
}

function normalizeReducedMotionFills(entries: readonly LoweredEntry[]): AtomMotion[] {
  const indexed = entries
    .map((entry, idx) => ({ entry, idx }))
    .sort((a, b) => a.entry.reducedStartTime - b.entry.reducedStartTime || a.idx - b.idx);

  const seenReduced = new Map<TargetKey, Map<string, Map<string, number>>>();
  const companions = new Map<number, AtomMotion>();
  const reducedPropsByIdx = new Map<number, readonly string[]>();
  const updatedAtoms = entries.map(entry => entry.atom);

  for (const { entry, idx } of indexed) {
    const atom = updatedAtoms[idx];
    const reducedKeyframes = atom.reducedMotion?.keyframes ?? atom.keyframes;
    const props = animatedPropertiesOfKeyframes(reducedKeyframes);
    if (props.length === 0) {
      continue;
    }
    reducedPropsByIdx.set(idx, props);

    const seenProps = getSeenPropertyMap(seenReduced, entry.canonicalElement, entry.reducedPseudoElement);
    const repeated = new Set<string>();
    const fresh = new Set<string>();

    for (const prop of props) {
      const earliest = seenProps.get(prop);
      if (earliest !== undefined && earliest < entry.reducedStartTime) {
        repeated.add(prop);
      } else {
        fresh.add(prop);
      }
      if (earliest === undefined || entry.reducedStartTime < earliest) {
        seenProps.set(prop, entry.reducedStartTime);
      }
    }

    if (entry.reducedStartTime <= 0) {
      continue;
    }

    const baseReducedFill = entry.baseReducedFill;
    const strippedReducedFill = withoutBackwardFill(baseReducedFill);
    const currentInheritedReducedFill = atom.reducedMotion?.fill ?? atom.fill;

    if (repeated.size === 0 || strippedReducedFill === baseReducedFill) {
      if (baseReducedFill !== undefined && currentInheritedReducedFill !== baseReducedFill) {
        updatedAtoms[idx] = {
          ...atom,
          reducedMotion: {
            ...(atom.reducedMotion ?? { duration: DEFAULT_REDUCED_MOTION_DURATION }),
            fill: baseReducedFill,
          },
        };
      }
      continue;
    }

    if (fresh.size === 0) {
      if (strippedReducedFill !== currentInheritedReducedFill) {
        updatedAtoms[idx] = {
          ...atom,
          reducedMotion: {
            ...(atom.reducedMotion ?? { duration: DEFAULT_REDUCED_MOTION_DURATION }),
            fill: strippedReducedFill,
          },
        };
      }
      continue;
    }

    // Split mixed reduced-motion keyframes so repeated properties drop backwards fill while fresh ones keep it.
    const effectiveReduced = buildEffectiveReducedOptions(atom);
    updatedAtoms[idx] = {
      ...atom,
      reducedMotion: {
        ...(atom.reducedMotion ?? { duration: DEFAULT_REDUCED_MOTION_DURATION }),
        keyframes: projectKeyframes(reducedKeyframes, repeated),
        fill: strippedReducedFill,
      },
    };
    companions.set(
      idx,
      createReducedOnlyCompanion(atom.target, {
        ...effectiveReduced,
        keyframes: projectKeyframes(reducedKeyframes, fresh),
        fill: baseReducedFill,
      }),
    );
  }

  // Detect any (canonicalElement, reducedPseudoElement, prop) whose reduced-motion chronological order
  // inverts normal atom order. In WAAPI, later-created animations win composite priority when both fill
  // forwards, so inverted entries emit reduced-only companions in chronological reducedStartTime order.
  const maxNormalIdxSeen = new Map<TargetKey, Map<string, Map<string, number>>>();
  const invertedByTarget = new Map<TargetKey, Map<string, Set<string>>>();
  let hasReducedOrderInversion = false;

  for (const { entry, idx } of indexed) {
    const props = reducedPropsByIdx.get(idx);
    if (props === undefined) {
      continue;
    }
    const maxIdxMap = getSeenPropertyMap(maxNormalIdxSeen, entry.canonicalElement, entry.reducedPseudoElement);
    for (const prop of props) {
      const prevMax = maxIdxMap.get(prop);
      if (prevMax !== undefined && idx < prevMax) {
        getInvertedPropertySet(invertedByTarget, entry.canonicalElement, entry.reducedPseudoElement).add(prop);
        hasReducedOrderInversion = true;
      }
      if (prevMax === undefined || idx > prevMax) {
        maxIdxMap.set(prop, idx);
      }
    }
  }

  if (!hasReducedOrderInversion) {
    const atoms: AtomMotion[] = [];
    for (let i = 0; i < updatedAtoms.length; i += 1) {
      atoms.push(updatedAtoms[i]);
      const companion = companions.get(i);
      if (companion !== undefined) {
        atoms.push(companion);
      }
    }
    return atoms;
  }

  const reorderedIndices = new Set<number>();
  for (const { entry, idx } of indexed) {
    const props = reducedPropsByIdx.get(idx);
    const invertedProps = invertedByTarget.get(entry.canonicalElement)?.get(entry.reducedPseudoElement);
    if (props !== undefined && invertedProps !== undefined && props.some(prop => invertedProps.has(prop))) {
      reorderedIndices.add(idx);
    }
  }

  const atoms: AtomMotion[] = [];
  for (let i = 0; i < updatedAtoms.length; i += 1) {
    if (reorderedIndices.has(i)) {
      atoms.push({
        ...updatedAtoms[i],
        reducedMotion: createNoopReducedMotion(updatedAtoms[i]),
      });
    } else {
      atoms.push(updatedAtoms[i]);
      const companion = companions.get(i);
      if (companion !== undefined) {
        atoms.push(companion);
      }
    }
  }

  for (const { idx } of indexed) {
    if (!reorderedIndices.has(idx)) {
      continue;
    }
    atoms.push(createReducedOnlyCompanion(updatedAtoms[idx].target, buildEffectiveReducedOptions(updatedAtoms[idx])));
    const companion = companions.get(idx);
    if (companion !== undefined) {
      atoms.push(companion);
    }
  }

  return atoms;
}

/**
 * Lowers a `ChoreographyMotion` POJO (`AtomMotion`, `HoldMotion`, `MotionLayer`, `SequenceMotion`,
 * `StaggerMotion`, or nested parallel arrays) into flat, chronologically ordered, target-bound `AtomMotion[]`
 * ready for WAAPI playback.
 *
 * - Resolves sequential cursors (`sequence`, `hold`, signed `gap`) and additive stagger offsets (`stagger`) once,
 *   accounting for `endDelay` and keeping empty subtrees transparent.
 * - Defaults `fill` to `'both'` on first choreographed/delayed occurrences while preserving explicit fill modes
 *   (including `'auto'`).
 * - Strips backwards fill (`'both' -> 'forwards'`, `'backwards' -> 'none'`) on strictly later steps targeting the
 *   same `(canonicalTarget, pseudoElement, property)` at positive start times, splitting mixed atoms so fresh
 *   properties retain their authored fill.
 * - Normalizes `reducedMotion` fill independently, zeros choreography delays under `prefers-reduced-motion` unless
 *   explicitly overridden, and defaults infinite iterations to `1` under reduced motion unless overridden.
 * - Emits a zero-property timing spacer if an authored event extends beyond the last animated end time.
 * - Never mutates its inputs.
 */
export function resolveChoreography(
  motion: ChoreographyMotion,
  rootOrOptions?: Element | ResolveChoreographyOptions,
): AtomMotion[] {
  const options: ResolveChoreographyOptions = isElement(rootOrOptions)
    ? { rootElement: rootOrOptions }
    : rootOrOptions ?? {};

  const { entries, summary } = lowerNode(motion, 0, undefined, false, options);

  // Order entries stably by (startTime, emissionIndex) for deterministic WAAPI composite order and fill normalization.
  const orderedEntries = entries
    .map((entry, emissionIndex) => ({ entry, emissionIndex }))
    .sort((a, b) => a.entry.startTime - b.entry.startTime || a.emissionIndex - b.emissionIndex)
    .map(({ entry }) => entry);

  const normalNormalized = normalizeNormalFills(orderedEntries);
  const atoms = normalizeReducedMotionFills(normalNormalized);

  // If a trailing hold (or authored event) extends past the latest animation end, emit a zero-property WAAPI spacer
  // so onMotionFinish waits for the full authored span.
  let maxPaintEnd = 0;
  for (const entry of entries) {
    if (!Number.isFinite(entry.observableEnd)) {
      maxPaintEnd = Number.POSITIVE_INFINITY;
      break;
    }
    if (entry.observableEnd > maxPaintEnd) {
      maxPaintEnd = entry.observableEnd;
    }
  }

  if (summary.hasEvent && Number.isFinite(summary.rawEnd) && Number.isFinite(maxPaintEnd)) {
    const authoredObs = Math.max(0, summary.rawEnd);
    if (authoredObs > maxPaintEnd) {
      atoms.push({
        keyframes: [],
        duration: assertFiniteTiming(authoredObs - maxPaintEnd, 'spacer duration'),
        delay: maxPaintEnd,
        reducedMotion: { duration: DEFAULT_REDUCED_MOTION_DURATION, delay: 0 },
      });
    }
  }

  return atoms;
}
