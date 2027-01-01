//@ backend dafny

export interface Bound {
  readonly unbounded: boolean;
  readonly value: number; //@ type real
}

export interface TimelineSummary {
  readonly hasEvent: boolean;
  readonly rawEnd: Bound;
}

export interface AtomTimingResult {
  readonly start: number; //@ type real
  readonly rawEnd: Bound;
  readonly observableEnd: Bound;
}

export interface NextSequenceStartResult {
  readonly status: string;
  readonly start: number; //@ type real
}

export interface SequenceChildSpec {
  readonly hasEvent: boolean;
  readonly relativeEnd: Bound;
}

export interface SequenceFoldResult {
  readonly status: string;
  readonly lastPresent: TimelineSummary;
  readonly totalExtent: TimelineSummary;
}

export interface SpacerResult {
  readonly emit: boolean;
  readonly delay: number; //@ type real
  readonly duration: number; //@ type real
}

export function activeSpanKernel(duration: number, count: Bound): Bound {
  //@ type duration real
  //@ requires duration >= 0.0
  //@ requires count.unbounded ? count.value === 0.0 : count.value >= 0.0
  if (duration === 0.0) {
    return { unbounded: false, value: 0.0 };
  }
  if (count.unbounded) {
    return { unbounded: true, value: 0.0 };
  }
  if (count.value === 0.0) {
    return { unbounded: false, value: 0.0 };
  }
  return { unbounded: false, value: duration * count.value };
}

export function observableEndKernel(rawEnd: Bound): Bound {
  //@ requires rawEnd.unbounded ? rawEnd.value === 0.0 : true
  if (rawEnd.unbounded) {
    return { unbounded: true, value: 0.0 };
  }
  return { unbounded: false, value: Math.max(0.0, rawEnd.value) };
}

export function atomTimingKernel(
  origin: number,
  atomDelay: number,
  duration: number,
  count: Bound,
  endDelay: number,
): AtomTimingResult {
  //@ type origin real
  //@ type atomDelay real
  //@ type duration real
  //@ type endDelay real
  //@ requires duration >= 0.0
  //@ requires count.unbounded ? count.value === 0.0 : count.value >= 0.0
  const start = origin + atomDelay;
  const span = activeSpanKernel(duration, count);
  const rawEnd: Bound = span.unbounded
    ? { unbounded: true, value: 0.0 }
    : { unbounded: false, value: start + span.value + endDelay };
  const observableEnd = observableEndKernel(rawEnd);
  return { start, rawEnd, observableEnd };
}

export function shiftSummaryKernel(delta: number, summary: TimelineSummary): TimelineSummary {
  //@ type delta real
  //@ requires summary.rawEnd.unbounded ? summary.rawEnd.value === 0.0 : true
  if (!summary.hasEvent) {
    return { hasEvent: false, rawEnd: { unbounded: false, value: 0.0 } };
  }
  if (summary.rawEnd.unbounded) {
    return { hasEvent: true, rawEnd: { unbounded: true, value: 0.0 } };
  }
  return { hasEvent: true, rawEnd: { unbounded: false, value: summary.rawEnd.value + delta } };
}

export function parallelMaxKernel(a: TimelineSummary, b: TimelineSummary): TimelineSummary {
  //@ requires a.rawEnd.unbounded ? a.rawEnd.value === 0.0 : true
  //@ requires b.rawEnd.unbounded ? b.rawEnd.value === 0.0 : true
  if (!a.hasEvent) {
    return b;
  }
  if (!b.hasEvent) {
    return a;
  }
  if (a.rawEnd.unbounded || b.rawEnd.unbounded) {
    return { hasEvent: true, rawEnd: { unbounded: true, value: 0.0 } };
  }
  return { hasEvent: true, rawEnd: { unbounded: false, value: Math.max(a.rawEnd.value, b.rawEnd.value) } };
}

export function holdSummaryKernel(origin: number, duration: number): TimelineSummary {
  //@ type origin real
  //@ type duration real
  //@ requires duration >= 0.0
  return { hasEvent: true, rawEnd: { unbounded: false, value: origin + duration } };
}

export function nextSequenceStartKernel(
  origin: number,
  previousSummary: TimelineSummary,
  gap: number,
): NextSequenceStartResult {
  //@ type origin real
  //@ type gap real
  //@ requires previousSummary.rawEnd.unbounded ? previousSummary.rawEnd.value === 0.0 : true
  if (!previousSummary.hasEvent) {
    return { status: 'ok', start: origin };
  }
  if (previousSummary.rawEnd.unbounded) {
    return { status: 'afterUnbounded', start: origin };
  }
  const resolvedEnd = Math.max(origin, previousSummary.rawEnd.value);
  const proposed = resolvedEnd + gap;
  if (proposed < origin) {
    return { status: 'beforeOrigin', start: proposed };
  }
  return { status: 'ok', start: proposed };
}

export function foldSequenceFromKernel(
  origin: number,
  gap: number,
  children: SequenceChildSpec[],
  idx: number,
  lastPresent: TimelineSummary,
  totalExtent: TimelineSummary,
): SequenceFoldResult {
  //@ type origin real
  //@ type gap real
  //@ requires 0 <= idx && idx <= children.length
  //@ requires lastPresent.rawEnd.unbounded ? lastPresent.rawEnd.value === 0.0 : true
  //@ requires totalExtent.rawEnd.unbounded ? totalExtent.rawEnd.value === 0.0 : true
  //@ decreases children.length - idx
  if (idx >= children.length) {
    return { status: 'ok', lastPresent, totalExtent };
  }
  const child = children[idx];
  if (!child.hasEvent) {
    return foldSequenceFromKernel(origin, gap, children, idx + 1, lastPresent, totalExtent);
  }
  const step = nextSequenceStartKernel(origin, lastPresent, gap);
  if (step.status !== 'ok') {
    return { status: step.status, lastPresent, totalExtent };
  }
  const childSummary: TimelineSummary = child.relativeEnd.unbounded
    ? { hasEvent: true, rawEnd: { unbounded: true, value: 0.0 } }
    : { hasEvent: true, rawEnd: { unbounded: false, value: step.start + child.relativeEnd.value } };
  const nextTotalExtent = parallelMaxKernel(totalExtent, childSummary);
  return foldSequenceFromKernel(origin, gap, children, idx + 1, childSummary, nextTotalExtent);
}

export function staggerRankKernel(n: number, i: number, reverse: boolean): number {
  //@ requires 0 <= i && i < n
  return reverse ? n - 1 - i : i;
}

export function memberStartKernel(
  origin: number,
  memberDelay: number,
  interval: number,
  n: number,
  i: number,
  reverse: boolean,
): number {
  //@ type origin real
  //@ type memberDelay real
  //@ type interval real
  //@ type \result real
  //@ requires 0 <= i && i < n
  //@ requires interval >= 0.0
  const rank = staggerRankKernel(n, i, reverse);
  return origin + memberDelay + rank * interval;
}

export function spacerKernel(maxPaintEnd: Bound, authoredSummary: TimelineSummary): SpacerResult {
  //@ requires maxPaintEnd.unbounded ? maxPaintEnd.value === 0.0 : maxPaintEnd.value >= 0.0
  //@ requires authoredSummary.rawEnd.unbounded ? authoredSummary.rawEnd.value === 0.0 : true
  if (!authoredSummary.hasEvent || authoredSummary.rawEnd.unbounded || maxPaintEnd.unbounded) {
    return { emit: false, delay: 0.0, duration: 0.0 };
  }
  const authoredObs = Math.max(0.0, authoredSummary.rawEnd.value);
  if (authoredObs > maxPaintEnd.value) {
    return { emit: true, delay: maxPaintEnd.value, duration: authoredObs - maxPaintEnd.value };
  }
  return { emit: false, delay: 0.0, duration: 0.0 };
}
