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

type PropertyAxis = 'physical' | 'logical';

interface BoxFamilyAxis {
  readonly family: string;
  readonly axis: PropertyAxis;
}

interface SeenTargetState {
  readonly longhands: Map<string, number>;
  readonly familyAxes: Map<string, { physical?: number; logical?: number }>;
}

const BORDER_TOP_LONGHANDS = ['borderTopWidth', 'borderTopStyle', 'borderTopColor'] as const;
const BORDER_RIGHT_LONGHANDS = ['borderRightWidth', 'borderRightStyle', 'borderRightColor'] as const;
const BORDER_BOTTOM_LONGHANDS = ['borderBottomWidth', 'borderBottomStyle', 'borderBottomColor'] as const;
const BORDER_LEFT_LONGHANDS = ['borderLeftWidth', 'borderLeftStyle', 'borderLeftColor'] as const;
const BORDER_BLOCK_START_LONGHANDS = [
  'borderBlockStartWidth',
  'borderBlockStartStyle',
  'borderBlockStartColor',
] as const;
const BORDER_BLOCK_END_LONGHANDS = ['borderBlockEndWidth', 'borderBlockEndStyle', 'borderBlockEndColor'] as const;
const BORDER_INLINE_START_LONGHANDS = [
  'borderInlineStartWidth',
  'borderInlineStartStyle',
  'borderInlineStartColor',
] as const;
const BORDER_INLINE_END_LONGHANDS = ['borderInlineEndWidth', 'borderInlineEndStyle', 'borderInlineEndColor'] as const;

const GRID_TEMPLATE_LONGHANDS = ['gridTemplateRows', 'gridTemplateColumns', 'gridTemplateAreas'] as const;
const FONT_VARIANT_LONGHANDS = [
  'fontVariantLigatures',
  'fontVariantCaps',
  'fontVariantAlternates',
  'fontVariantNumeric',
  'fontVariantEastAsian',
  'fontVariantPosition',
] as const;

/**
 * Standard WAAPI camelCase CSS shorthand-to-longhand expansions for fill normalization and composite-order tracking.
 * Aliases such as `float` -> `cssFloat` are normalized here as well.
 */
const CSS_SHORTHAND_LONGHANDS: Readonly<Record<string, readonly string[]>> = {
  // Aliases
  float: ['cssFloat'],
  wordWrap: ['overflowWrap'],
  pageBreakBefore: ['breakBefore'],
  pageBreakAfter: ['breakAfter'],
  pageBreakInside: ['breakInside'],
  gridRowGap: ['rowGap'],
  gridColumnGap: ['columnGap'],

  // Box model — physical
  margin: ['marginTop', 'marginRight', 'marginBottom', 'marginLeft'],
  padding: ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'],
  inset: ['top', 'right', 'bottom', 'left'],
  scrollMargin: ['scrollMarginTop', 'scrollMarginRight', 'scrollMarginBottom', 'scrollMarginLeft'],
  scrollPadding: ['scrollPaddingTop', 'scrollPaddingRight', 'scrollPaddingBottom', 'scrollPaddingLeft'],

  // Box model — logical
  marginBlock: ['marginBlockStart', 'marginBlockEnd'],
  marginInline: ['marginInlineStart', 'marginInlineEnd'],
  paddingBlock: ['paddingBlockStart', 'paddingBlockEnd'],
  paddingInline: ['paddingInlineStart', 'paddingInlineEnd'],
  insetBlock: ['insetBlockStart', 'insetBlockEnd'],
  insetInline: ['insetInlineStart', 'insetInlineEnd'],
  scrollMarginBlock: ['scrollMarginBlockStart', 'scrollMarginBlockEnd'],
  scrollMarginInline: ['scrollMarginInlineStart', 'scrollMarginInlineEnd'],
  scrollPaddingBlock: ['scrollPaddingBlockStart', 'scrollPaddingBlockEnd'],
  scrollPaddingInline: ['scrollPaddingInlineStart', 'scrollPaddingInlineEnd'],

  // Borders — physical
  borderWidth: ['borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth'],
  borderStyle: ['borderTopStyle', 'borderRightStyle', 'borderBottomStyle', 'borderLeftStyle'],
  borderColor: ['borderTopColor', 'borderRightColor', 'borderBottomColor', 'borderLeftColor'],
  borderTop: BORDER_TOP_LONGHANDS,
  borderRight: BORDER_RIGHT_LONGHANDS,
  borderBottom: BORDER_BOTTOM_LONGHANDS,
  borderLeft: BORDER_LEFT_LONGHANDS,
  border: [...BORDER_TOP_LONGHANDS, ...BORDER_RIGHT_LONGHANDS, ...BORDER_BOTTOM_LONGHANDS, ...BORDER_LEFT_LONGHANDS],
  borderRadius: ['borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomRightRadius', 'borderBottomLeftRadius'],
  borderImage: ['borderImageSource', 'borderImageSlice', 'borderImageWidth', 'borderImageOutset', 'borderImageRepeat'],

  // Borders — logical
  borderBlockWidth: ['borderBlockStartWidth', 'borderBlockEndWidth'],
  borderBlockStyle: ['borderBlockStartStyle', 'borderBlockEndStyle'],
  borderBlockColor: ['borderBlockStartColor', 'borderBlockEndColor'],
  borderBlockStart: BORDER_BLOCK_START_LONGHANDS,
  borderBlockEnd: BORDER_BLOCK_END_LONGHANDS,
  borderBlock: [...BORDER_BLOCK_START_LONGHANDS, ...BORDER_BLOCK_END_LONGHANDS],
  borderInlineWidth: ['borderInlineStartWidth', 'borderInlineEndWidth'],
  borderInlineStyle: ['borderInlineStartStyle', 'borderInlineEndStyle'],
  borderInlineColor: ['borderInlineStartColor', 'borderInlineEndColor'],
  borderInlineStart: BORDER_INLINE_START_LONGHANDS,
  borderInlineEnd: BORDER_INLINE_END_LONGHANDS,
  borderInline: [...BORDER_INLINE_START_LONGHANDS, ...BORDER_INLINE_END_LONGHANDS],

  // Grid & Flex
  gridTemplate: GRID_TEMPLATE_LONGHANDS,
  grid: [...GRID_TEMPLATE_LONGHANDS, 'gridAutoRows', 'gridAutoColumns', 'gridAutoFlow'],
  gridRow: ['gridRowStart', 'gridRowEnd'],
  gridColumn: ['gridColumnStart', 'gridColumnEnd'],
  gridArea: ['gridRowStart', 'gridColumnStart', 'gridRowEnd', 'gridColumnEnd'],
  gap: ['rowGap', 'columnGap'],
  gridGap: ['rowGap', 'columnGap'],
  flex: ['flexGrow', 'flexShrink', 'flexBasis'],
  flexFlow: ['flexDirection', 'flexWrap'],

  // Other animatable CSS shorthands
  outline: ['outlineWidth', 'outlineStyle', 'outlineColor'],
  background: [
    'backgroundImage',
    'backgroundPositionX',
    'backgroundPositionY',
    'backgroundSize',
    'backgroundRepeat',
    'backgroundOrigin',
    'backgroundClip',
    'backgroundAttachment',
    'backgroundColor',
  ],
  backgroundPosition: ['backgroundPositionX', 'backgroundPositionY'],
  columns: ['columnWidth', 'columnCount'],
  columnRule: ['columnRuleWidth', 'columnRuleStyle', 'columnRuleColor'],
  overflow: ['overflowX', 'overflowY'],
  overscrollBehavior: ['overscrollBehaviorX', 'overscrollBehaviorY'],
  placeContent: ['alignContent', 'justifyContent'],
  placeItems: ['alignItems', 'justifyItems'],
  placeSelf: ['alignSelf', 'justifySelf'],
  fontVariant: FONT_VARIANT_LONGHANDS,
  font: ['fontStyle', ...FONT_VARIANT_LONGHANDS, 'fontWeight', 'fontStretch', 'fontSize', 'lineHeight', 'fontFamily'],
  textDecoration: ['textDecorationLine', 'textDecorationStyle', 'textDecorationColor', 'textDecorationThickness'],
  textEmphasis: ['textEmphasisStyle', 'textEmphasisColor'],
  textWrap: ['textWrapMode', 'textWrapStyle'],
  whiteSpace: ['whiteSpaceCollapse', 'textWrapMode'],
  mask: ['maskImage', 'maskMode', 'maskRepeat', 'maskPosition', 'maskClip', 'maskOrigin', 'maskSize', 'maskComposite'],
  maskBorder: [
    'maskBorderSource',
    'maskBorderSlice',
    'maskBorderWidth',
    'maskBorderOutset',
    'maskBorderRepeat',
    'maskBorderMode',
  ],
  cssOffset: ['offsetPosition', 'offsetPath', 'offsetDistance', 'offsetRotate', 'offsetAnchor'],
  listStyle: ['listStylePosition', 'listStyleImage', 'listStyleType'],
  marker: ['markerStart', 'markerMid', 'markerEnd'],
  container: ['containerName', 'containerType'],
  containIntrinsicSize: ['containIntrinsicWidth', 'containIntrinsicHeight'],
};

function buildBoxFamilyMap(): ReadonlyMap<string, BoxFamilyAxis> {
  const families: ReadonlyArray<readonly [string, readonly string[], readonly string[]]> = [
    [
      'margin',
      ['marginTop', 'marginRight', 'marginBottom', 'marginLeft'],
      ['marginBlockStart', 'marginBlockEnd', 'marginInlineStart', 'marginInlineEnd'],
    ],
    [
      'padding',
      ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'],
      ['paddingBlockStart', 'paddingBlockEnd', 'paddingInlineStart', 'paddingInlineEnd'],
    ],
    [
      'inset',
      ['top', 'right', 'bottom', 'left'],
      ['insetBlockStart', 'insetBlockEnd', 'insetInlineStart', 'insetInlineEnd'],
    ],
    [
      'scrollMargin',
      ['scrollMarginTop', 'scrollMarginRight', 'scrollMarginBottom', 'scrollMarginLeft'],
      ['scrollMarginBlockStart', 'scrollMarginBlockEnd', 'scrollMarginInlineStart', 'scrollMarginInlineEnd'],
    ],
    [
      'scrollPadding',
      ['scrollPaddingTop', 'scrollPaddingRight', 'scrollPaddingBottom', 'scrollPaddingLeft'],
      ['scrollPaddingBlockStart', 'scrollPaddingBlockEnd', 'scrollPaddingInlineStart', 'scrollPaddingInlineEnd'],
    ],
    [
      'borderWidth',
      ['borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth'],
      ['borderBlockStartWidth', 'borderBlockEndWidth', 'borderInlineStartWidth', 'borderInlineEndWidth'],
    ],
    [
      'borderStyle',
      ['borderTopStyle', 'borderRightStyle', 'borderBottomStyle', 'borderLeftStyle'],
      ['borderBlockStartStyle', 'borderBlockEndStyle', 'borderInlineStartStyle', 'borderInlineEndStyle'],
    ],
    [
      'borderColor',
      ['borderTopColor', 'borderRightColor', 'borderBottomColor', 'borderLeftColor'],
      ['borderBlockStartColor', 'borderBlockEndColor', 'borderInlineStartColor', 'borderInlineEndColor'],
    ],
    [
      'borderRadius',
      ['borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomRightRadius', 'borderBottomLeftRadius'],
      ['borderStartStartRadius', 'borderStartEndRadius', 'borderEndStartRadius', 'borderEndEndRadius'],
    ],
    ['size', ['width', 'height'], ['inlineSize', 'blockSize']],
    ['minSize', ['minWidth', 'minHeight'], ['minInlineSize', 'minBlockSize']],
    ['maxSize', ['maxWidth', 'maxHeight'], ['maxInlineSize', 'maxBlockSize']],
    ['overflow', ['overflowX', 'overflowY'], ['overflowInline', 'overflowBlock']],
    [
      'overscrollBehavior',
      ['overscrollBehaviorX', 'overscrollBehaviorY'],
      ['overscrollBehaviorInline', 'overscrollBehaviorBlock'],
    ],
    [
      'containIntrinsicSize',
      ['containIntrinsicWidth', 'containIntrinsicHeight'],
      ['containIntrinsicInlineSize', 'containIntrinsicBlockSize'],
    ],
  ];

  const map = new Map<string, BoxFamilyAxis>();
  for (const [family, physical, logical] of families) {
    for (const prop of physical) {
      map.set(prop, { family, axis: 'physical' });
    }
    for (const prop of logical) {
      map.set(prop, { family, axis: 'logical' });
    }
  }
  return map;
}

const LONGHAND_BOX_FAMILY = buildBoxFamilyMap();

function expandAnimatedProperty(prop: string): readonly string[] {
  if (prop === 'all') {
    throw new TypeError(
      'Choreography does not support the "all" shorthand in keyframes because its expanded properties cannot be normalized deterministically.',
    );
  }
  return CSS_SHORTHAND_LONGHANDS[prop] ?? [prop];
}

function getSeenTargetState(
  table: Map<TargetKey, Map<string, SeenTargetState>>,
  targetKey: TargetKey,
  pseudoElement: string,
): SeenTargetState {
  let byPseudo = table.get(targetKey);
  if (byPseudo === undefined) {
    byPseudo = new Map<string, SeenTargetState>();
    table.set(targetKey, byPseudo);
  }
  let state = byPseudo.get(pseudoElement);
  if (state === undefined) {
    state = {
      longhands: new Map<string, number>(),
      familyAxes: new Map<string, { physical?: number; logical?: number }>(),
    };
    byPseudo.set(pseudoElement, state);
  }
  return state;
}

function classifyAndRecordAnimatedProperties(
  seenState: SeenTargetState,
  authoredProps: readonly string[],
  startTime: number,
  needsBackwardNormalization: boolean,
): {
  repeated: Set<string>;
  fresh: Set<string>;
  canonicalLonghands: string[];
} {
  const repeated = new Set<string>();
  const fresh = new Set<string>();
  const canonicalLonghandsSet = new Set<string>();
  const expandedByProp: Array<{ prop: string; longhands: readonly string[] }> = [];

  for (const prop of authoredProps) {
    const longhands = expandAnimatedProperty(prop);
    expandedByProp.push({ prop, longhands });
    let repeatedCount = 0;
    let conflictingFamily: string | undefined;

    for (const lh of longhands) {
      canonicalLonghandsSet.add(lh);
      const earliest = seenState.longhands.get(lh);
      if (earliest !== undefined && earliest < startTime) {
        repeatedCount += 1;
      }
      const boxAxis = LONGHAND_BOX_FAMILY.get(lh);
      if (boxAxis !== undefined && conflictingFamily === undefined) {
        const axisTimes = seenState.familyAxes.get(boxAxis.family);
        const oppositeEarliest = boxAxis.axis === 'physical' ? axisTimes?.logical : axisTimes?.physical;
        if (oppositeEarliest !== undefined && oppositeEarliest < startTime) {
          conflictingFamily = boxAxis.family;
        }
      }
    }

    if (needsBackwardNormalization) {
      if (conflictingFamily !== undefined) {
        throw new TypeError(
          `Choreography cannot normalize backwards fill for "${prop}" after an earlier opposite physical/logical property in the "${conflictingFamily}" family because their overlap depends on computed writing mode and direction. Use consistently physical or consistently logical properties, or set an explicit non-backwards fill (such as 'forwards').`,
        );
      }
      if (repeatedCount > 0 && repeatedCount < longhands.length) {
        throw new TypeError(
          `Choreography cannot split backwards fill for shorthand "${prop}" because only some of its longhands were animated earlier. Animate explicit longhands instead, or set an explicit non-backwards fill (such as 'forwards').`,
        );
      }
    }

    if (repeatedCount === longhands.length) {
      repeated.add(prop);
    } else {
      fresh.add(prop);
    }
  }

  // Record all expanded longhands and box-family axes after evaluating this step so same-step properties
  // never mark each other as repeated.
  for (const { longhands } of expandedByProp) {
    for (const lh of longhands) {
      const earliest = seenState.longhands.get(lh);
      if (earliest === undefined || startTime < earliest) {
        seenState.longhands.set(lh, startTime);
      }
      const boxAxis = LONGHAND_BOX_FAMILY.get(lh);
      if (boxAxis !== undefined) {
        let axisTimes = seenState.familyAxes.get(boxAxis.family);
        if (axisTimes === undefined) {
          axisTimes = {};
          seenState.familyAxes.set(boxAxis.family, axisTimes);
        }
        const prev = axisTimes[boxAxis.axis];
        if (prev === undefined || startTime < prev) {
          axisTimes[boxAxis.axis] = startTime;
        }
      }
    }
  }

  return { repeated, fresh, canonicalLonghands: Array.from(canonicalLonghandsSet) };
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

  // Match useAnimateAtoms object-spread override semantics: an explicit `reducedMotion.pseudoElement`
  // (including `null` or own `undefined`) overrides `atom.pseudoElement` back to the element itself.
  const reducedPseudoElement =
    atom.reducedMotion !== undefined && Object.prototype.hasOwnProperty.call(atom.reducedMotion, 'pseudoElement')
      ? atom.reducedMotion.pseudoElement ?? ''
      : atom.pseudoElement ?? '';

  return {
    atom: nextAtom,
    canonicalElement,
    pseudoElement: atom.pseudoElement ?? '',
    reducedPseudoElement,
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
  const seenNormal = new Map<TargetKey, Map<string, SeenTargetState>>();
  const normalized: LoweredEntry[] = [];

  for (const entry of orderedEntries) {
    const props = animatedPropertiesOfKeyframes(entry.atom.keyframes);
    if (props.length === 0) {
      normalized.push(entry);
      continue;
    }

    const strippedFill = withoutBackwardFill(entry.atom.fill);
    const needsBackwardNormalization = entry.startTime > 0 && strippedFill !== entry.atom.fill;
    const seenState = getSeenTargetState(seenNormal, entry.canonicalElement, entry.pseudoElement);
    const { repeated, fresh } = classifyAndRecordAnimatedProperties(
      seenState,
      props,
      entry.startTime,
      needsBackwardNormalization,
    );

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
  return {
    ...(target !== undefined ? { target } : {}),
    keyframes: [],
    duration: 0,
    delay: 0,
    iterations: 1,
    fill: 'none',
    reducedMotion: reducedMotion.fill === undefined ? { ...reducedMotion, fill: 'forwards' } : reducedMotion,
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

function normalizeReducedMotionFills(entries: readonly LoweredEntry[]): AtomMotion[] {
  const indexed = entries
    .map((entry, idx) => ({ entry, idx }))
    .sort((a, b) => a.entry.reducedStartTime - b.entry.reducedStartTime || a.idx - b.idx);

  const seenReduced = new Map<TargetKey, Map<string, SeenTargetState>>();
  const companions = new Map<number, AtomMotion>();
  const reducedLonghandsByIdx = new Map<number, readonly string[]>();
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
    const needsBackwardNormalization = entry.reducedStartTime > 0 && strippedReducedFill !== baseReducedFill;
    const seenState = getSeenTargetState(seenReduced, entry.canonicalElement, entry.reducedPseudoElement);
    const { repeated, fresh, canonicalLonghands } = classifyAndRecordAnimatedProperties(
      seenState,
      props,
      entry.reducedStartTime,
      needsBackwardNormalization,
    );
    reducedLonghandsByIdx.set(idx, canonicalLonghands);

    if (entry.reducedStartTime <= 0) {
      continue;
    }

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

  // Detect any (canonicalElement, reducedPseudoElement, longhand) whose reduced-motion chronological order
  // inverts normal atom order. In WAAPI, later-created animations win composite priority when both fill
  // forwards, so when a (canonicalElement, reducedPseudoElement) group has any inversion, emit all
  // reduced-motion entries for that group as reduced-only companions in chronological reducedStartTime order
  // so multi-property atoms never invert other properties on the same target.
  const maxNormalIdxSeen = new Map<TargetKey, Map<string, SeenTargetState>>();
  const invertedTargets = new Map<TargetKey, Set<string>>();
  let hasReducedOrderInversion = false;

  for (const { entry, idx } of indexed) {
    const longhands = reducedLonghandsByIdx.get(idx);
    if (longhands === undefined) {
      continue;
    }
    const maxState = getSeenTargetState(maxNormalIdxSeen, entry.canonicalElement, entry.reducedPseudoElement);
    for (const lh of longhands) {
      const prevMax = maxState.longhands.get(lh);
      if (prevMax !== undefined && idx < prevMax) {
        markInvertedTargetPseudo(invertedTargets, entry.canonicalElement, entry.reducedPseudoElement);
        hasReducedOrderInversion = true;
      }
      const boxAxis = LONGHAND_BOX_FAMILY.get(lh);
      if (boxAxis !== undefined) {
        const axisMax = maxState.familyAxes.get(boxAxis.family);
        const oppositePrevMax = boxAxis.axis === 'physical' ? axisMax?.logical : axisMax?.physical;
        if (oppositePrevMax !== undefined && idx < oppositePrevMax) {
          markInvertedTargetPseudo(invertedTargets, entry.canonicalElement, entry.reducedPseudoElement);
          hasReducedOrderInversion = true;
        }
      }
    }
    for (const lh of longhands) {
      const prevMax = maxState.longhands.get(lh);
      if (prevMax === undefined || idx > prevMax) {
        maxState.longhands.set(lh, idx);
      }
      const boxAxis = LONGHAND_BOX_FAMILY.get(lh);
      if (boxAxis !== undefined) {
        let axisMax = maxState.familyAxes.get(boxAxis.family);
        if (axisMax === undefined) {
          axisMax = {};
          maxState.familyAxes.set(boxAxis.family, axisMax);
        }
        const prevAxis = axisMax[boxAxis.axis];
        if (prevAxis === undefined || idx > prevAxis) {
          axisMax[boxAxis.axis] = idx;
        }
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
      reducedLonghandsByIdx.has(idx) &&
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
 *   same `(canonicalTarget, pseudoElement, canonicalLonghand)` at positive start times, expanding standard CSS
 *   shorthands (e.g. `margin` to `marginTop`/`marginRight`/`marginBottom`/`marginLeft`) and splitting mixed atoms
 *   so fresh properties retain their authored fill. Rejects unsupported `all` keyframes, partial shorthand overlaps
 *   that require splitting backwards fill (e.g. `marginLeft` followed by `margin` with backwards fill), and mixed
 *   physical/logical box-family steps whose overlap depends on computed writing mode.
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
