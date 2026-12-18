//@ backend dafny

export interface OptReal {
  readonly present: boolean;
  readonly value: number; //@ type real
}

export interface CollapseTimingParamsModel {
  readonly duration: OptReal;
  readonly exitDuration: OptReal;
  readonly sizeDuration: OptReal;
  readonly opacityDuration: OptReal;
  readonly exitSizeDuration: OptReal;
  readonly exitOpacityDuration: OptReal;
  readonly delay: OptReal;
  readonly exitDelay: OptReal;
  readonly staggerDelay: OptReal;
  readonly exitStaggerDelay: OptReal;
}

export interface CollapseResolvedTiming {
  readonly duration: number; //@ type real
  readonly exitDuration: number; //@ type real
  readonly sizeDuration: number; //@ type real
  readonly opacityDuration: number; //@ type real
  readonly exitSizeDuration: number; //@ type real
  readonly exitOpacityDuration: number; //@ type real
  readonly delay: number; //@ type real
  readonly exitDelay: number; //@ type real
  readonly staggerDelay: number; //@ type real
  readonly exitStaggerDelay: number; //@ type real
  readonly enterSizeDelay: number; //@ type real
  readonly enterOpacityDelay: number; //@ type real
  readonly exitOpacityDelay: number; //@ type real
  readonly exitSizeDelay: number; //@ type real
}

export function absentReal(): OptReal {
  return { present: false, value: 0.0 };
}

export function pickReal(opt: OptReal, fallback: number): number {
  //@ type fallback real
  //@ type \result real
  return opt.present ? opt.value : fallback;
}

export function mergeReal(base: OptReal, override: OptReal): OptReal {
  return override.present ? override : base;
}

/**
 * Models the exact timing default cascade and atom delay scheduling of
 * `collapsePresenceFn` in `src/components/Collapse/Collapse.ts`.
 */
export function resolveCollapseTimingKernel(params: CollapseTimingParamsModel): CollapseResolvedTiming {
  const duration = pickReal(params.duration, 200.0);
  const exitDuration = pickReal(params.exitDuration, duration);
  const sizeDuration = pickReal(params.sizeDuration, duration);
  const opacityDuration = pickReal(params.opacityDuration, sizeDuration);
  const exitSizeDuration = pickReal(params.exitSizeDuration, exitDuration);
  const exitOpacityDuration = pickReal(params.exitOpacityDuration, exitSizeDuration);

  const delay = pickReal(params.delay, 0.0);
  const exitDelay = pickReal(params.exitDelay, delay);
  const staggerDelay = pickReal(params.staggerDelay, 0.0);
  const exitStaggerDelay = pickReal(params.exitStaggerDelay, staggerDelay);

  return {
    duration,
    exitDuration,
    sizeDuration,
    opacityDuration,
    exitSizeDuration,
    exitOpacityDuration,
    delay,
    exitDelay,
    staggerDelay,
    exitStaggerDelay,
    enterSizeDelay: delay,
    enterOpacityDelay: delay + staggerDelay,
    exitOpacityDelay: exitDelay,
    exitSizeDelay: exitDelay + exitStaggerDelay,
  };
}

/**
 * Pointwise defined-override merge of Collapse variant defaults with mapped overrides.
 */
export function mergeCollapseTimingKernel(
  defaults: CollapseTimingParamsModel,
  overrides: CollapseTimingParamsModel,
): CollapseTimingParamsModel {
  return {
    duration: mergeReal(defaults.duration, overrides.duration),
    exitDuration: mergeReal(defaults.exitDuration, overrides.exitDuration),
    sizeDuration: mergeReal(defaults.sizeDuration, overrides.sizeDuration),
    opacityDuration: mergeReal(defaults.opacityDuration, overrides.opacityDuration),
    exitSizeDuration: mergeReal(defaults.exitSizeDuration, overrides.exitSizeDuration),
    exitOpacityDuration: mergeReal(defaults.exitOpacityDuration, overrides.exitOpacityDuration),
    delay: mergeReal(defaults.delay, overrides.delay),
    exitDelay: mergeReal(defaults.exitDelay, overrides.exitDelay),
    staggerDelay: mergeReal(defaults.staggerDelay, overrides.staggerDelay),
    exitStaggerDelay: mergeReal(defaults.exitStaggerDelay, overrides.exitStaggerDelay),
  };
}

/**
 * Models `mapCollapseInParams` timing projection in `src/components/Collapse/Collapse.ts`:
 * projects only enter timing (`duration`, `delay`, `sizeDuration`, `opacityDuration`, `staggerDelay`)
 * and strips all `exit*` keys.
 */
export function mapCollapseInTimingKernel(caller: CollapseTimingParamsModel): CollapseTimingParamsModel {
  const absent = absentReal();
  return {
    duration: caller.duration,
    exitDuration: absent,
    sizeDuration: caller.sizeDuration,
    opacityDuration: caller.opacityDuration,
    exitSizeDuration: absent,
    exitOpacityDuration: absent,
    delay: caller.delay,
    exitDelay: absent,
    staggerDelay: caller.staggerDelay,
    exitStaggerDelay: absent,
  };
}

/**
 * Models `mapCollapseOutParams` timing projection in `src/components/Collapse/Collapse.ts`:
 * maps single-axis timing (`duration`, `delay`, `sizeDuration`, `opacityDuration`, `staggerDelay`)
 * onto (`exitDuration`, `exitDelay`, `exitSizeDuration`, `exitOpacityDuration`, `exitStaggerDelay`)
 * and ignores caller-supplied `exit*` keys.
 */
export function mapCollapseOutTimingKernel(caller: CollapseTimingParamsModel): CollapseTimingParamsModel {
  const absent = absentReal();
  return {
    duration: absent,
    exitDuration: caller.duration,
    sizeDuration: absent,
    opacityDuration: absent,
    exitSizeDuration: caller.sizeDuration,
    exitOpacityDuration: caller.opacityDuration,
    delay: absent,
    exitDelay: caller.delay,
    staggerDelay: absent,
    exitStaggerDelay: caller.staggerDelay,
  };
}

/**
 * Exact timing defaults authored on `CollapseDelayed` in `src/components/Collapse/Collapse.ts`.
 */
export function collapseDelayedDefaultsKernel(): CollapseTimingParamsModel {
  const absent = absentReal();
  return {
    duration: absent,
    exitDuration: absent,
    sizeDuration: { present: true, value: 200.0 },
    opacityDuration: { present: true, value: 400.0 },
    exitSizeDuration: { present: true, value: 200.0 },
    exitOpacityDuration: { present: true, value: 400.0 },
    delay: absent,
    exitDelay: absent,
    staggerDelay: { present: true, value: 200.0 },
    exitStaggerDelay: { present: true, value: 400.0 },
  };
}

export function evalCollapseInKernel(
  defaults: CollapseTimingParamsModel,
  caller: CollapseTimingParamsModel,
): CollapseResolvedTiming {
  return resolveCollapseTimingKernel(mergeCollapseTimingKernel(defaults, mapCollapseInTimingKernel(caller)));
}

export function evalCollapseOutKernel(
  defaults: CollapseTimingParamsModel,
  caller: CollapseTimingParamsModel,
): CollapseResolvedTiming {
  return resolveCollapseTimingKernel(mergeCollapseTimingKernel(defaults, mapCollapseOutTimingKernel(caller)));
}
