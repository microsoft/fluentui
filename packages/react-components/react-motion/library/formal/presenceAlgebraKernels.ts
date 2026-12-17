//@ backend dafny

/**
 * Three-state representation of a single property slot on a JS parameter object:
 * - `absent`: property is not an own property on the object
 * - `undef`: own property is present with value `undefined` (e.g. from `{ duration }` destructuring)
 * - `val`: own property is defined (covers `0`, `false`, `""`, and all other non-undefined values via `id`)
 */
export type ParamCell =
  | { readonly kind: 'absent' }
  | { readonly kind: 'undef' }
  | { readonly kind: 'val'; readonly id: number };

/**
 * Canonical 10-slot layout for a temporal presence component with one pose dimension
 * (plus shared non-pose props) and three enter/exit timing pairs:
 *
 * 0: fromPose      1: inPose        2: toPose
 * 3: duration      4: exitDuration
 * 5: easing        6: exitEasing
 * 7: delay         8: exitDelay
 * 9: shared
 */
export const SLOT_FROM = 0;
export const SLOT_IN = 1;
export const SLOT_TO = 2;
export const SLOT_DURATION = 3;
export const SLOT_EXIT_DURATION = 4;
export const SLOT_EASING = 5;
export const SLOT_EXIT_EASING = 6;
export const SLOT_DELAY = 7;
export const SLOT_EXIT_DELAY = 8;
export const SLOT_SHARED = 9;
export const CANONICAL_SLOTS = 10;

/**
 * Strips own `undefined` values from a single parameter cell (`undef` -> `absent`),
 * leaving `absent` and defined `val(id)` unchanged.
 */
export function stripUndefinedCell(cell: ParamCell): ParamCell {
  //@ verify
  return cell.kind === 'undef' ? { kind: 'absent' } : cell;
}

/**
 * Strips own enumerable keys whose value is `undefined` from a parameter object.
 * Models `stripUndefined` in `src/utils/stripUndefined.ts`.
 */
export function stripUndefinedKernel(params: readonly ParamCell[]): ParamCell[] {
  //@ verify
  //@ ensures \result.length === params.length
  return params.map(cell => stripUndefinedCell(cell));
}

/**
 * JS object-spread precedence (`{ ...defaults, ...overrides }`) for a single key:
 * an absent override inherits `defaultCell`; an own `undef` or defined `val` overrides it.
 */
export function spreadMergeCell(defaultCell: ParamCell, overrideCell: ParamCell): ParamCell {
  //@ verify
  return overrideCell.kind === 'absent' ? defaultCell : overrideCell;
}

/**
 * Pointwise shallow spread `{ ...defaults, ...overrides }`.
 */
export function spreadMerge(defaults: readonly ParamCell[], overrides: readonly ParamCell[]): ParamCell[] {
  //@ verify
  //@ requires defaults.length === overrides.length
  //@ ensures \result.length === defaults.length
  return defaults.map((defaultCell, idx) => spreadMergeCell(defaultCell, overrides[idx]));
}

/**
 * Defined-override precedence for a single key: only a defined `val(id)` overrides `defaultCell`.
 * Both `absent` and `undef` inherit `defaultCell`.
 */
export function definedMergeCell(defaultCell: ParamCell, overrideCell: ParamCell): ParamCell {
  //@ verify
  return overrideCell.kind === 'val' ? overrideCell : defaultCell;
}

/**
 * Pointwise defined-override merge, equivalent to `{ ...defaults, ...stripUndefined(overrides) }`.
 */
export function definedMerge(defaults: readonly ParamCell[], overrides: readonly ParamCell[]): ParamCell[] {
  //@ verify
  //@ requires defaults.length === overrides.length
  //@ ensures \result.length === defaults.length
  return defaults.map((defaultCell, idx) => definedMergeCell(defaultCell, overrides[idx]));
}

/**
 * Simulates JS object destructuring `const { k } = obj`: reading an absent key produces `undef`
 * when re-emitted as `{ k }` in an object literal!
 */
export function readDestructuredCell(cell: ParamCell): ParamCell {
  //@ verify
  return cell.kind === 'val' ? cell : { kind: 'undef' };
}

/**
 * Canonical `.In` adapter written in idiomatic JS destructuring style:
 * `({ fromPose, duration, easing, delay, shared }) => ({ fromPose, duration, easing, delay, shared })`.
 * Notice omitted props arrive as `undef` (not `absent`), proving why `stripUndefinedKernel` is required.
 */
export function mapTemporalInDestructured(inParams: readonly ParamCell[]): ParamCell[] {
  //@ verify
  //@ requires inParams.length === CANONICAL_SLOTS
  //@ ensures \result.length === CANONICAL_SLOTS
  return [
    readDestructuredCell(inParams[SLOT_FROM]),
    { kind: 'absent' },
    { kind: 'absent' },
    readDestructuredCell(inParams[SLOT_DURATION]),
    { kind: 'absent' },
    readDestructuredCell(inParams[SLOT_EASING]),
    { kind: 'absent' },
    readDestructuredCell(inParams[SLOT_DELAY]),
    { kind: 'absent' },
    readDestructuredCell(inParams[SLOT_SHARED]),
  ];
}

/**
 * Canonical single-axis `.Out` adapter written in idiomatic JS destructuring style:
 * `({ toPose, duration, easing, delay, shared }) => ({ toPose, exitDuration: duration, exitEasing: easing, exitDelay: delay, shared })`.
 * Maps `.Out`'s single timing axis (`duration`/`easing`/`delay`) onto `exit*` slots
 * and drops enter/settled/duplicate exit keys.
 */
export function mapTemporalOutSingleAxisDestructured(outParams: readonly ParamCell[]): ParamCell[] {
  //@ verify
  //@ requires outParams.length === CANONICAL_SLOTS
  //@ ensures \result.length === CANONICAL_SLOTS
  return [
    { kind: 'absent' },
    { kind: 'absent' },
    readDestructuredCell(outParams[SLOT_TO]),
    { kind: 'absent' },
    readDestructuredCell(outParams[SLOT_DURATION]),
    { kind: 'absent' },
    readDestructuredCell(outParams[SLOT_EASING]),
    { kind: 'absent' },
    readDestructuredCell(outParams[SLOT_DELAY]),
    readDestructuredCell(outParams[SLOT_SHARED]),
  ];
}

/**
 * Models PR #37215's dual-axis `.Out` behavior (accepting BOTH `duration` and `exitDuration`
 * on `.Out`, copying `duration -> exitDuration` only when `exitDuration` is undefined).
 * Included strictly to exhibit the formal counterexample under `createMotionComponentVariant(V.Out, ...)`.
 */
export function mapTemporalOutDualAxisPR37215(outParams: readonly ParamCell[]): ParamCell[] {
  //@ verify
  //@ requires outParams.length === CANONICAL_SLOTS
  //@ ensures \result.length === CANONICAL_SLOTS
  const exitDur =
    outParams[SLOT_EXIT_DURATION].kind === 'val'
      ? outParams[SLOT_EXIT_DURATION]
      : outParams[SLOT_DURATION].kind === 'val'
      ? outParams[SLOT_DURATION]
      : outParams[SLOT_EXIT_DURATION];
  const exitEas =
    outParams[SLOT_EXIT_EASING].kind === 'val'
      ? outParams[SLOT_EXIT_EASING]
      : outParams[SLOT_EASING].kind === 'val'
      ? outParams[SLOT_EASING]
      : outParams[SLOT_EXIT_EASING];
  const exitDel =
    outParams[SLOT_EXIT_DELAY].kind === 'val'
      ? outParams[SLOT_EXIT_DELAY]
      : outParams[SLOT_DELAY].kind === 'val'
      ? outParams[SLOT_DELAY]
      : outParams[SLOT_EXIT_DELAY];
  return [
    { kind: 'absent' },
    { kind: 'absent' },
    outParams[SLOT_TO],
    outParams[SLOT_DURATION],
    exitDur,
    outParams[SLOT_EASING],
    exitEas,
    outParams[SLOT_DELAY],
    exitDel,
    outParams[SLOT_SHARED],
  ];
}

/**
 * Evaluates `.In` under the simplified functional presence architecture:
 * `merge(defaults, stripUndefined(mapIn(inParams)))`.
 */
export function evalTemporalIn(defaults: readonly ParamCell[], inParams: readonly ParamCell[]): ParamCell[] {
  //@ verify
  //@ requires defaults.length === CANONICAL_SLOTS
  //@ requires inParams.length === CANONICAL_SLOTS
  //@ ensures \result.length === CANONICAL_SLOTS
  return spreadMerge(defaults, stripUndefinedKernel(mapTemporalInDestructured(inParams)));
}

/**
 * Evaluates `.Out` under the simplified functional presence architecture:
 * `merge(defaults, stripUndefined(mapOut(outParams)))`.
 */
export function evalTemporalOut(defaults: readonly ParamCell[], outParams: readonly ParamCell[]): ParamCell[] {
  //@ verify
  //@ requires defaults.length === CANONICAL_SLOTS
  //@ requires outParams.length === CANONICAL_SLOTS
  //@ ensures \result.length === CANONICAL_SLOTS
  return spreadMerge(defaults, stripUndefinedKernel(mapTemporalOutSingleAxisDestructured(outParams)));
}

/**
 * Evaluates `createMotionComponentVariant(C.In, motionVariantIn)` with `runtimeIn`:
 * `createMotionComponentVariant` strips own `undefined` keys from both `motionVariantIn`
 * and `runtimeIn` before merging, then calls `.In`'s motion function (`evalTemporalIn`).
 */
export function evalInMotionVariant(
  presenceDefaults: readonly ParamCell[],
  motionVariantIn: readonly ParamCell[],
  runtimeIn: readonly ParamCell[],
): ParamCell[] {
  //@ verify
  //@ requires presenceDefaults.length === CANONICAL_SLOTS
  //@ requires motionVariantIn.length === CANONICAL_SLOTS
  //@ requires runtimeIn.length === CANONICAL_SLOTS
  //@ ensures \result.length === CANONICAL_SLOTS
  const combinedIn = spreadMerge(stripUndefinedKernel(motionVariantIn), stripUndefinedKernel(runtimeIn));
  return evalTemporalIn(presenceDefaults, combinedIn);
}

/**
 * Evaluates `createMotionComponentVariant(C.Out, motionVariantOut)` with `runtimeOut`:
 * `createMotionComponentVariant` strips own `undefined` keys from both `motionVariantOut`
 * and `runtimeOut` before merging, then calls `.Out`'s motion function (`evalTemporalOut`).
 */
export function evalOutMotionVariant(
  presenceDefaults: readonly ParamCell[],
  motionVariantOut: readonly ParamCell[],
  runtimeOut: readonly ParamCell[],
): ParamCell[] {
  //@ verify
  //@ requires presenceDefaults.length === CANONICAL_SLOTS
  //@ requires motionVariantOut.length === CANONICAL_SLOTS
  //@ requires runtimeOut.length === CANONICAL_SLOTS
  //@ ensures \result.length === CANONICAL_SLOTS
  const combinedOut = spreadMerge(stripUndefinedKernel(motionVariantOut), stripUndefinedKernel(runtimeOut));
  return evalTemporalOut(presenceDefaults, combinedOut);
}

/**
 * Evaluates `createMotionComponentVariant(C.Out, motionVariantOut)` under PR #37215's dual-axis `.Out`.
 */
export function evalOutMotionVariantDualAxisPR37215(
  presenceDefaults: readonly ParamCell[],
  motionVariantOut: readonly ParamCell[],
  runtimeOut: readonly ParamCell[],
): ParamCell[] {
  //@ verify
  //@ requires presenceDefaults.length === CANONICAL_SLOTS
  //@ requires motionVariantOut.length === CANONICAL_SLOTS
  //@ requires runtimeOut.length === CANONICAL_SLOTS
  //@ ensures \result.length === CANONICAL_SLOTS
  const combinedOut = spreadMerge(motionVariantOut, runtimeOut);
  return spreadMerge(presenceDefaults, mapTemporalOutDualAxisPR37215(combinedOut));
}
