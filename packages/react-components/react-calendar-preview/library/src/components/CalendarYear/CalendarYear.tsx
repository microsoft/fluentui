'use client';

import * as React from 'react';
import type { RefAttributes } from '@fluentui/react-utilities';
import { useCalendarYear_unstable } from './useCalendarYear';
import { useCalendarYearStyles_unstable } from './useCalendarYearStyles.styles';
import { renderCalendarYear_unstable } from './renderCalendarYear';
import type { CalendarYearHandle, CalendarYearProps } from './CalendarYear.types';

/**
 * The year picker: a year-range header with navigation controls above a grid of years.
 */
export const CalendarYear: React.ForwardRefExoticComponent<CalendarYearProps & RefAttributes<CalendarYearHandle>> =
  React.forwardRef<CalendarYearHandle, CalendarYearProps>((props, ref) => {
    const state = useCalendarYear_unstable(props, ref);

    useCalendarYearStyles_unstable(state);

    return renderCalendarYear_unstable(state);
  });

CalendarYear.displayName = 'CalendarYear';
