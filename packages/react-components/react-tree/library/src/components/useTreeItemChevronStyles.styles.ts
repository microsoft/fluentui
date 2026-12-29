'use client';

import { makeResetStyles } from '@griffel/react';
import { durations, curves } from '@fluentui/react-motion';

export const useTreeItemChevronStyles = makeResetStyles({
  transitionProperty: 'transform',
  transitionDuration: `${durations.durationNormal}ms`,
  transitionTimingFunction: curves.curveEasyEaseMax,

  '@media screen and (prefers-reduced-motion: reduce)': {
    transitionDuration: '0.01ms',
  },
});
