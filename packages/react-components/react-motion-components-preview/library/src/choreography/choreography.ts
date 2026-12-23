import type { AtomMotion } from '@fluentui/react-motion';
import { normalizeNormalFills, normalizeReducedMotionFills } from './fillNormalization';
import {
  DEFAULT_REDUCED_MOTION_DURATION,
  assertFiniteTiming,
  assertValidDelay,
  assertValidGap,
  assertValidHoldDuration,
  assertValidStartInterval,
  isElement,
  isHoldMotion,
  isMotionLayer,
  isSequenceMotion,
  isStaggerMotion,
  lowerNode,
  resolveTargetElements,
} from './timing';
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

export { resolveTargetElements };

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
 *   properties retain their authored fill. Fill normalization matches exact authored keyframe property names; when
 *   sequencing overlapping CSS shorthands and longhands or physical and logical box properties, use consistent
 *   property names or an explicit non-backwards fill.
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
