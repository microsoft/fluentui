import type { AtomMotion } from '@fluentui/react-motion';
import { animatedPropertiesOfKeyframes, projectKeyframes, withoutBackwardFill } from './keyframeProjection';
import { DEFAULT_REDUCED_MOTION_DURATION, type LoweredEntry, type TargetKey } from './timing';

function getSeenProperties(
  table: Map<TargetKey, Map<string, Map<string, number>>>,
  targetKey: TargetKey,
  pseudoElement: string,
): Map<string, number> {
  let byPseudo = table.get(targetKey);
  if (byPseudo === undefined) {
    byPseudo = new Map<string, Map<string, number>>();
    table.set(targetKey, byPseudo);
  }
  let props = byPseudo.get(pseudoElement);
  if (props === undefined) {
    props = new Map<string, number>();
    byPseudo.set(pseudoElement, props);
  }
  return props;
}

function classifyAndRecordAnimatedProperties(
  seenProps: Map<string, number>,
  authoredProps: readonly string[],
  startTime: number,
): {
  repeated: Set<string>;
  fresh: Set<string>;
} {
  const repeated = new Set<string>();
  const fresh = new Set<string>();

  for (const prop of authoredProps) {
    const earliest = seenProps.get(prop);
    if (earliest !== undefined && earliest < startTime) {
      repeated.add(prop);
    } else {
      fresh.add(prop);
    }
  }

  // Record all authored properties after evaluating this step so same-step properties
  // never mark each other as repeated.
  for (const prop of authoredProps) {
    const earliest = seenProps.get(prop);
    if (earliest === undefined || startTime < earliest) {
      seenProps.set(prop, startTime);
    }
  }

  return { repeated, fresh };
}

/**
 * Strips backwards fill on strictly later atoms targeting the same `(canonicalElement, pseudoElement, property)`
 * at positive start times, splitting mixed repeated/fresh atoms while preserving WAAPI keyframe offsets.
 *
 * @internal
 */
export function normalizeNormalFills(orderedEntries: readonly LoweredEntry[]): LoweredEntry[] {
  const seenNormal = new Map<TargetKey, Map<string, Map<string, number>>>();
  const normalized: LoweredEntry[] = [];

  for (const entry of orderedEntries) {
    const props = animatedPropertiesOfKeyframes(entry.atom.keyframes);
    if (props.length === 0) {
      normalized.push(entry);
      continue;
    }

    const strippedFill = withoutBackwardFill(entry.atom.fill);
    const needsBackwardNormalization = entry.startTime > 0 && strippedFill !== entry.atom.fill;
    const seenProps = getSeenProperties(seenNormal, entry.canonicalElement, entry.pseudoElement);
    const { repeated, fresh } = classifyAndRecordAnimatedProperties(seenProps, props, entry.startTime);

    if (!needsBackwardNormalization || repeated.size === 0) {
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
  const merged = {
    ...normalOptions,
    ...(reducedMotion ?? { duration: DEFAULT_REDUCED_MOTION_DURATION }),
  };
  return {
    ...merged,
    keyframes: merged.keyframes ?? keyframes,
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
  // Preserve explicit own `fill` (including own `fill: undefined`, which overrides DEFAULT_ANIMATION_OPTIONS to 'auto').
  // Only materialize `'forwards'` when `fill` was omitted so the companion's outer `fill: 'none'` does not leak in.
  const hasOwnFill = Object.prototype.hasOwnProperty.call(reducedMotion, 'fill');
  return {
    ...(target !== undefined ? { target } : {}),
    keyframes: [],
    duration: 0,
    delay: 0,
    iterations: 1,
    fill: 'none',
    reducedMotion: hasOwnFill ? reducedMotion : { ...reducedMotion, fill: 'forwards' },
  };
}

function markInvertedTargetPseudo(
  invertedTargets: Map<TargetKey, Set<string>>,
  canonicalElement: TargetKey,
  pseudoElement: string,
): void {
  let pseudos = invertedTargets.get(canonicalElement);
  if (pseudos === undefined) {
    pseudos = new Set<string>();
    invertedTargets.set(canonicalElement, pseudos);
  }
  pseudos.add(pseudoElement);
}

/**
 * Normalizes `reducedMotion` fill independently by exact authored property name and emits reduced-only
 * companions in chronological order whenever reduced-motion timing inverts normal playback order.
 *
 * @internal
 */
export function normalizeReducedMotionFills(entries: readonly LoweredEntry[]): AtomMotion[] {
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

    const baseReducedFill = entry.baseReducedFill;
    const strippedReducedFill = withoutBackwardFill(baseReducedFill);
    const seenProps = getSeenProperties(seenReduced, entry.canonicalElement, entry.reducedPseudoElement);
    const { repeated, fresh } = classifyAndRecordAnimatedProperties(seenProps, props, entry.reducedStartTime);
    reducedPropsByIdx.set(idx, props);

    if (entry.reducedStartTime <= 0) {
      continue;
    }

    const hasOwnCurrentReducedFill =
      atom.reducedMotion !== undefined && Object.prototype.hasOwnProperty.call(atom.reducedMotion, 'fill');
    const currentInheritedReducedFill = hasOwnCurrentReducedFill ? atom.reducedMotion!.fill : atom.fill;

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
  // forwards, so when a (canonicalElement, reducedPseudoElement) group has any inversion, emit all
  // reduced-motion entries for that group as reduced-only companions in chronological reducedStartTime order
  // so multi-property atoms never invert other properties on the same target.
  const maxNormalIdxSeen = new Map<TargetKey, Map<string, Map<string, number>>>();
  const invertedTargets = new Map<TargetKey, Set<string>>();
  let hasReducedOrderInversion = false;

  for (const { entry, idx } of indexed) {
    const props = reducedPropsByIdx.get(idx);
    if (props === undefined) {
      continue;
    }
    const maxByProp = getSeenProperties(maxNormalIdxSeen, entry.canonicalElement, entry.reducedPseudoElement);
    for (const prop of props) {
      const prevMax = maxByProp.get(prop);
      if (prevMax !== undefined && idx < prevMax) {
        markInvertedTargetPseudo(invertedTargets, entry.canonicalElement, entry.reducedPseudoElement);
        hasReducedOrderInversion = true;
      }
    }
    for (const prop of props) {
      const prevMax = maxByProp.get(prop);
      if (prevMax === undefined || idx > prevMax) {
        maxByProp.set(prop, idx);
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
    if (
      reducedPropsByIdx.has(idx) &&
      invertedTargets.get(entry.canonicalElement)?.has(entry.reducedPseudoElement) === true
    ) {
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
