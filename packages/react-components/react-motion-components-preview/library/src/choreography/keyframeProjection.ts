const NON_STYLE_KEYFRAME_KEYS = new Set(['offset', 'easing', 'composite']);

/**
 * Returns the distinct authored CSS property names present across `keyframes`, in first-seen order.
 *
 * @internal
 */
export function animatedPropertiesOfKeyframes(keyframes: readonly Keyframe[]): string[] {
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

/**
 * Computes WAAPI keyframe offsets (0..1) following the Web Animations spacing rules so splitting
 * mixed-property keyframes preserves original frame timing.
 *
 * @internal
 */
export function computeWaapiOffsets(keyframes: readonly Keyframe[]): number[] {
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

/**
 * Projects `keyframes` onto `allowedProps`, materializing computed WAAPI offsets whenever any frame is dropped.
 *
 * @internal
 */
export function projectKeyframes(keyframes: readonly Keyframe[], allowedProps: ReadonlySet<string>): Keyframe[] {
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

/**
 * Strips the backwards component from a WAAPI `FillMode` (`'both' -> 'forwards'`, `'backwards' -> 'none'`).
 *
 * @internal
 */
export function withoutBackwardFill(fill: FillMode | undefined): FillMode | undefined {
  if (fill === 'both') {
    return 'forwards';
  }
  if (fill === 'backwards') {
    return 'none';
  }
  return fill;
}
