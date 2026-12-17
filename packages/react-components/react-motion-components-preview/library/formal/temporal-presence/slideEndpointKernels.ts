//@ backend dafny

/**
 * Optional encoded value cell (0 models `'0px'` for translation coordinates;
 * arbitrary integer IDs model distinct CSS lengths, durations, or easing tokens).
 */
export interface OptVal {
  readonly present: boolean;
  readonly value: number;
}

export interface SlideParamsModel {
  readonly fromX: OptVal;
  readonly fromY: OptVal;
  readonly inX: OptVal;
  readonly inY: OptVal;
  readonly toX: OptVal;
  readonly toY: OptVal;
  readonly duration: OptVal;
  readonly exitDuration: OptVal;
  readonly easing: OptVal;
  readonly exitEasing: OptVal;
  readonly delay: OptVal;
  readonly exitDelay: OptVal;
}

export interface SlidePosesResult {
  readonly fromX: number;
  readonly fromY: number;
  readonly inX: number;
  readonly inY: number;
  readonly toX: number;
  readonly toY: number;
}

export function absentVal(): OptVal {
  return { present: false, value: 0 };
}

export function pickVal(opt: OptVal, fallback: number): number {
  return opt.present ? opt.value : fallback;
}

export function mergeVal(base: OptVal, override: OptVal): OptVal {
  return override.present ? override : base;
}

/**
 * Models `slidePresenceFn` endpoint resolution in `src/components/Slide/Slide.ts`:
 * omitted `toX`/`toY` mirror `(fromX, fromY)`; authoring either destination axis
 * defaults the other destination axis to `'0px'` (`0`) instead of leaking `from*`.
 */
export function resolveSlideEndpointsKernel(params: SlideParamsModel): SlidePosesResult {
  const fromX = pickVal(params.fromX, 0);
  const fromY = pickVal(params.fromY, 0);
  const inX = pickVal(params.inX, 0);
  const inY = pickVal(params.inY, 0);
  const hasExplicitTo = params.toX.present || params.toY.present;
  const toX = hasExplicitTo ? pickVal(params.toX, 0) : fromX;
  const toY = hasExplicitTo ? pickVal(params.toY, 0) : fromY;
  return { fromX, fromY, inX, inY, toX, toY };
}

/**
 * Pointwise defined-override merge of variant defaults with mapped overrides.
 */
export function mergeSlideParamsKernel(defaults: SlideParamsModel, overrides: SlideParamsModel): SlideParamsModel {
  return {
    fromX: mergeVal(defaults.fromX, overrides.fromX),
    fromY: mergeVal(defaults.fromY, overrides.fromY),
    inX: mergeVal(defaults.inX, overrides.inX),
    inY: mergeVal(defaults.inY, overrides.inY),
    toX: mergeVal(defaults.toX, overrides.toX),
    toY: mergeVal(defaults.toY, overrides.toY),
    duration: mergeVal(defaults.duration, overrides.duration),
    exitDuration: mergeVal(defaults.exitDuration, overrides.exitDuration),
    easing: mergeVal(defaults.easing, overrides.easing),
    exitEasing: mergeVal(defaults.exitEasing, overrides.exitEasing),
    delay: mergeVal(defaults.delay, overrides.delay),
    exitDelay: mergeVal(defaults.exitDelay, overrides.exitDelay),
  };
}

/**
 * Models `mapSlideInParams` in `src/components/Slide/Slide.ts`:
 * projects only enter pose (`fromX`, `fromY`) and enter timing (`duration`, `easing`, `delay`),
 * stripping `inX`, `inY`, `toX`, `toY`, and `exit*` keys even from widened runtime objects.
 */
export function mapSlideInParamsKernel(caller: SlideParamsModel): SlideParamsModel {
  const absent = absentVal();
  return {
    fromX: caller.fromX,
    fromY: caller.fromY,
    inX: absent,
    inY: absent,
    toX: absent,
    toY: absent,
    duration: caller.duration,
    exitDuration: absent,
    easing: caller.easing,
    exitEasing: absent,
    delay: caller.delay,
    exitDelay: absent,
  };
}

/**
 * Models `mapSlideOutParams` in `src/components/Slide/Slide.ts`:
 * projects only exit pose (`toX`, `toY`) and maps single-axis timing
 * (`duration`, `easing`, `delay`) onto (`exitDuration`, `exitEasing`, `exitDelay`),
 * stripping `fromX`, `fromY`, `inX`, `inY`, and caller-supplied `exit*` keys.
 */
export function mapSlideOutParamsKernel(caller: SlideParamsModel): SlideParamsModel {
  const absent = absentVal();
  return {
    fromX: absent,
    fromY: absent,
    inX: absent,
    inY: absent,
    toX: caller.toX,
    toY: caller.toY,
    duration: absent,
    exitDuration: caller.duration,
    easing: absent,
    exitEasing: caller.easing,
    delay: absent,
    exitDelay: caller.delay,
  };
}

export function evalSlideInKernel(defaults: SlideParamsModel, caller: SlideParamsModel): SlidePosesResult {
  return resolveSlideEndpointsKernel(mergeSlideParamsKernel(defaults, mapSlideInParamsKernel(caller)));
}

export function evalSlideOutKernel(defaults: SlideParamsModel, caller: SlideParamsModel): SlidePosesResult {
  return resolveSlideEndpointsKernel(mergeSlideParamsKernel(defaults, mapSlideOutParamsKernel(caller)));
}
