type AtomCore = { keyframes: Keyframe[] } & KeyframeEffectOptions;

export type AtomMotion = AtomCore & {
  /**
   * Optional target element to animate instead of the motion component's root element.
   * When omitted, the motion animates the root element wrapped by the motion component.
   */
  target?: Element;

  /**
   * Allows to specify a reduced motion version of the animation. If provided, the settings will be used when the
   * user has enabled the reduced motion setting in the operating system (i.e `prefers-reduced-motion` media query is
   * active). If not provided, the duration of the animation will be overridden to be 1ms.
   *
   * Note, if `keyframes` are provided, they will be used instead of the regular `keyframes`.
   */
  reducedMotion?: Partial<AtomCore>;
};

export type PresenceDirection = 'enter' | 'exit';

export type PresenceMotion = Record<PresenceDirection, AtomMotion | AtomMotion[]>;

/**
 * Common duration parameters for presence motion components.
 */
export type PresenceDuration = {
  /** Time (ms) for the enter transition, or for playback on `.In` (and `.Out` when `poseProps` is configured). */
  duration?: number;

  /** Time (ms) for the exit transition. The motion definition determines the default. */
  exitDuration?: number;
};

/**
 * Common easing parameters for presence motion components.
 */
export type PresenceEasing = {
  /** Easing curve for the enter transition, or for playback on `.In` (and `.Out` when `poseProps` is configured). */
  easing?: string;

  /** Easing curve for the exit transition. The motion definition determines the default. */
  exitEasing?: string;
};

/**
 * Common delay parameters for presence motion components.
 */
export type PresenceDelay = {
  /** Time (ms) to delay the enter transition, or playback on `.In` (and `.Out` when `poseProps` is configured). */
  delay?: EffectTiming['delay'];

  /** Time (ms) to delay the exit transition. The motion definition determines the default. */
  exitDelay?: EffectTiming['delay'];
};

/**
 * Base presence parameters combining duration, easing, and delay for motion components.
 *
 * When configuring `options.poseProps` on `createPresenceComponent`, extend this type (or keep ordinary
 * `duration`/`easing`/`delay` assignable to their `exit*` counterparts in every union branch) because `.Out`
 * copies defined ordinary timing values onto undefined `exit*` keys at runtime.
 */
export type BasePresenceParams = PresenceDuration & PresenceEasing & PresenceDelay;

/**
 * A motion param should be a primitive value that can be serialized to JSON and could be potentially used a plain
 * dependency for React hooks.
 */
export type MotionParam = boolean | number | string;

export type AtomMotionFn<MotionParams extends Record<string, MotionParam> = {}> = (
  params: { element: HTMLElement } & MotionParams,
) => AtomMotion | AtomMotion[];

export type PresenceMotionFn<MotionParams extends Record<string, MotionParam> = {}> = (
  params: { element: HTMLElement } & MotionParams,
) => PresenceMotion;

// ---

export type AnimationHandle = Pick<Animation, 'cancel' | 'finish' | 'pause' | 'play' | 'playbackRate' | 'reverse'> & {
  setMotionEndCallbacks: (onfinish: () => void, oncancel: () => void) => void;
  isRunning: () => boolean;
  dispose: () => void;
};

export type MotionImperativeRef = {
  /** Sets the playback rate of the animation, where 1 is normal speed. */
  setPlaybackRate: (rate: number) => void;

  /** Sets the state of the animation to running or paused. */
  setPlayState: (state: 'running' | 'paused') => void;
};
