import type { BasePresenceParams, AnimateOpacity } from '../../types';

export type SlideParams = BasePresenceParams &
  AnimateOpacity & {
    /** X translate before entering. Defaults to `'0px'`. */
    fromX?: string;

    /** Y translate before entering. Defaults to `'0px'`. */
    fromY?: string;

    /** X translate while present. Defaults to `'0px'`. */
    inX?: string;

    /** Y translate while present. Defaults to `'0px'`. */
    inY?: string;

    /**
     * X translate after exiting.
     * When neither `toX` nor `toY` is provided, exit defaults to `(fromX, fromY)`.
     * When either `toX` or `toY` is provided, the omitted exit axis defaults to `'0px'`.
     */
    toX?: string;

    /**
     * Y translate after exiting.
     * When neither `toX` nor `toY` is provided, exit defaults to `(fromX, fromY)`.
     * When either `toX` or `toY` is provided, the omitted exit axis defaults to `'0px'`.
     */
    toY?: string;

    /** Legacy alias for both X endpoints. Prefer `fromX` (and optionally `toX`). */
    outX?: string;

    /** Legacy alias for both Y endpoints. Prefer `fromY` (and optionally `toY`). */
    outY?: string;
  };
