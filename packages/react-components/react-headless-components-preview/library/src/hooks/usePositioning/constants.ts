export const GAP = 8;

export const ABOVE = 'above';
export const BELOW = 'below';
export const BEFORE = 'before';
export const AFTER = 'after';

export const POSITIONS = {
  above: ABOVE,
  below: BELOW,
  before: BEFORE,
  after: AFTER,
} as const;

export const START = 'start';
export const CENTER = 'center';
export const END = 'end';

export const ALIGNMENTS = {
  start: START,
  center: CENTER,
  end: END,
} as const;

/** The physical sides, each next to its opposite */
export const PHYSICAL_SIDES = ['top', 'bottom', 'left', 'right'];
