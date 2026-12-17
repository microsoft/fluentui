import type { AnimateOpacity, BasePresenceParams, PresenceDirectionalTiming } from '../../types';

export type SlideParams = BasePresenceParams &
  AnimateOpacity & {
    /** X translate before entering, or the starting X translate on `.In`. Defaults to `'0px'`. */
    fromX?: string;

    /** Y translate before entering, or the starting Y translate on `.In`. Defaults to `'0px'`. */
    fromY?: string;

    /** X translate while present. Defaults to `'0px'`. Only configurable directly on the root presence component; directional variants inherit their configured present pose. */
    inX?: string;

    /** Y translate while present. Defaults to `'0px'`. Only configurable directly on the root presence component; directional variants inherit their configured present pose. */
    inY?: string;

    /**
     * X translate after exiting, or the ending X translate on `.Out`.
     * Mirrors `fromX` when neither destination axis is authored; otherwise defaults to `'0px'`.
     */
    toX?: string;

    /**
     * Y translate after exiting, or the ending Y translate on `.Out`.
     * Mirrors `fromY` when neither destination axis is authored; otherwise defaults to `'0px'`.
     */
    toY?: string;
  };

/** Directional parameters accepted by `Slide.In` (and its variants). */
export type SlideInParams = PresenceDirectionalTiming & Pick<SlideParams, 'fromX' | 'fromY' | 'animateOpacity'>;

/** Directional parameters accepted by `Slide.Out` (and its variants). */
export type SlideOutParams = PresenceDirectionalTiming & Pick<SlideParams, 'toX' | 'toY' | 'animateOpacity'>;
