import type { BasePresenceParams, AnimateOpacity } from '../../types';

export type SlideParams = BasePresenceParams &
  AnimateOpacity & {
    /** X translate before entering, or the starting X translate on `.In`. Defaults to `'0px'`. */
    fromX?: string;

    /** Y translate before entering, or the starting Y translate on `.In`. Defaults to `'0px'`. */
    fromY?: string;

    /** X translate while present. Defaults to `'0px'`. Only used by the root presence component. */
    inX?: string;

    /** Y translate while present. Defaults to `'0px'`. Only used by the root presence component. */
    inY?: string;

    /** X translate after exiting, or the ending X translate on `.Out`. Root presence mirrors `fromX` if neither destination axis is authored; otherwise defaults to `'0px'`. `.Out` defaults to `'0px'`. */
    toX?: string;

    /** Y translate after exiting, or the ending Y translate on `.Out`. Root presence mirrors `fromY` if neither destination axis is authored; otherwise defaults to `'0px'`. `.Out` defaults to `'0px'`. */
    toY?: string;
  };
