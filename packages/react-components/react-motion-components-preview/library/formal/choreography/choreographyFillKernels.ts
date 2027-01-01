//@ backend dafny

export interface FillRow {
  readonly ordinal: number;
  readonly effectTargetId: number;
  readonly signedStart: number; //@ type real
  readonly fill: string;
  readonly properties: number[];
}

export interface SeenEntry {
  readonly effectTargetId: number;
  readonly propertyId: number;
  readonly start: number; //@ type real
}

export interface PropertyPartition {
  readonly repeated: number[];
  readonly fresh: number[];
}

export function effectiveFillKernel(authoredFill: string, choreographed: boolean, signedStart: number): string {
  //@ type signedStart real
  if (authoredFill !== '') {
    return authoredFill;
  }
  if (choreographed || signedStart > 0.0) {
    return 'both';
  }
  return '';
}

export function withoutBackwardKernel(fill: string): string {
  if (fill === 'both') {
    return 'forwards';
  }
  if (fill === 'backwards') {
    return 'none';
  }
  return fill;
}

export function rowPrecedesKernel(a: FillRow, b: FillRow): boolean {
  return a.signedStart < b.signedStart || (a.signedStart === b.signedStart && a.ordinal <= b.ordinal);
}

export function insertSortedRowKernel(row: FillRow, sorted: FillRow[], idx: number): FillRow[] {
  //@ requires 0 <= idx && idx <= sorted.length
  //@ decreases sorted.length - idx
  if (idx >= sorted.length) {
    return [row];
  }
  const current = sorted[idx];
  if (rowPrecedesKernel(row, current)) {
    return [row, ...sorted.slice(idx)];
  }
  return [current, ...insertSortedRowKernel(row, sorted, idx + 1)];
}

export function stableOrderFromKernel(rows: FillRow[], idx: number): FillRow[] {
  //@ requires 0 <= idx && idx <= rows.length
  //@ decreases rows.length - idx
  if (idx >= rows.length) {
    return [];
  }
  const tailSorted = stableOrderFromKernel(rows, idx + 1);
  return insertSortedRowKernel(rows[idx], tailSorted, 0);
}

export function stableOrderKernel(rows: FillRow[]): FillRow[] {
  return stableOrderFromKernel(rows, 0);
}

export function hasEarlierSeenKernel(
  seen: SeenEntry[],
  effectTargetId: number,
  propertyId: number,
  currentStart: number,
  idx: number,
): boolean {
  //@ type currentStart real
  //@ requires 0 <= idx && idx <= seen.length
  //@ decreases seen.length - idx
  if (idx >= seen.length) {
    return false;
  }
  const entry = seen[idx];
  if (entry.effectTargetId === effectTargetId && entry.propertyId === propertyId && entry.start < currentStart) {
    return true;
  }
  return hasEarlierSeenKernel(seen, effectTargetId, propertyId, currentStart, idx + 1);
}

export function partitionPropertiesFromKernel(
  seen: SeenEntry[],
  effectTargetId: number,
  currentStart: number,
  properties: number[],
  idx: number,
): PropertyPartition {
  //@ type currentStart real
  //@ requires 0 <= idx && idx <= properties.length
  //@ decreases properties.length - idx
  if (idx >= properties.length) {
    return { repeated: [], fresh: [] };
  }
  const propId = properties[idx];
  const rest = partitionPropertiesFromKernel(seen, effectTargetId, currentStart, properties, idx + 1);
  if (hasEarlierSeenKernel(seen, effectTargetId, propId, currentStart, 0)) {
    return { repeated: [propId, ...rest.repeated], fresh: rest.fresh };
  }
  return { repeated: rest.repeated, fresh: [propId, ...rest.fresh] };
}

export function partitionPropertiesKernel(
  seen: SeenEntry[],
  effectTargetId: number,
  currentStart: number,
  properties: number[],
): PropertyPartition {
  //@ type currentStart real
  return partitionPropertiesFromKernel(seen, effectTargetId, currentStart, properties, 0);
}

export function buildSeenEntriesKernel(
  effectTargetId: number,
  start: number,
  properties: number[],
  idx: number,
): SeenEntry[] {
  //@ type start real
  //@ requires 0 <= idx && idx <= properties.length
  //@ decreases properties.length - idx
  if (idx >= properties.length) {
    return [];
  }
  const entry: SeenEntry = {
    effectTargetId,
    propertyId: properties[idx],
    start,
  };
  return [entry, ...buildSeenEntriesKernel(effectTargetId, start, properties, idx + 1)];
}

export function normalizeRowKernel(row: FillRow, seen: SeenEntry[]): FillRow[] {
  if (row.signedStart <= 0.0 || row.properties.length === 0) {
    return [row];
  }
  const strippedFill = withoutBackwardKernel(row.fill);
  if (strippedFill === row.fill) {
    return [row];
  }
  const part = partitionPropertiesKernel(seen, row.effectTargetId, row.signedStart, row.properties);
  if (part.repeated.length === 0) {
    return [row];
  }
  if (part.fresh.length === 0) {
    return [
      {
        ordinal: row.ordinal,
        effectTargetId: row.effectTargetId,
        signedStart: row.signedStart,
        fill: strippedFill,
        properties: row.properties,
      },
    ];
  }
  return [
    {
      ordinal: row.ordinal,
      effectTargetId: row.effectTargetId,
      signedStart: row.signedStart,
      fill: strippedFill,
      properties: part.repeated,
    },
    {
      ordinal: row.ordinal,
      effectTargetId: row.effectTargetId,
      signedStart: row.signedStart,
      fill: row.fill,
      properties: part.fresh,
    },
  ];
}

export function normalizeFromKernel(rows: FillRow[], idx: number, seen: SeenEntry[]): FillRow[] {
  //@ requires 0 <= idx && idx <= rows.length
  //@ decreases rows.length - idx
  if (idx >= rows.length) {
    return [];
  }
  const row = rows[idx];
  const emitted = normalizeRowKernel(row, seen);
  const added = buildSeenEntriesKernel(row.effectTargetId, row.signedStart, row.properties, 0);
  const nextSeen = [...seen, ...added];
  const rest = normalizeFromKernel(rows, idx + 1, nextSeen);
  return [...emitted, ...rest];
}

export function normalizeTimelineFillKernel(rows: FillRow[]): FillRow[] {
  const ordered = stableOrderKernel(rows);
  return normalizeFromKernel(ordered, 0, []);
}
