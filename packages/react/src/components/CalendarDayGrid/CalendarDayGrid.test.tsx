import * as React from 'react';
import { render } from '@testing-library/react';
import { CalendarDayGrid } from './CalendarDayGrid';
import { defaultCalendarStrings } from '../Calendar/index';
import {
  DEFAULT_DATE_FORMATTING,
  DateRangeType,
  DayOfWeek,
  FirstWeekOfYear,
  getWeekNumbersInMonth,
} from '@fluentui/date-time-utilities';
import { isConformant } from '../../common/isConformant';
import { getTheme } from '../../Styling';
import { styles } from './CalendarDayGrid.styles';

describe('CalendarDayGrid', () => {
  const gridProps = {
    strings: defaultCalendarStrings,
    selectedDate: new Date(2026, 8, 11),
    dateRangeType: DateRangeType.Week,
    firstDayOfWeek: DayOfWeek.Sunday,
    firstWeekOfYear: FirstWeekOfYear.FirstFullWeek,
    dateTimeFormatter: DEFAULT_DATE_FORMATTING,
    onNavigateDate: jest.fn(),
    showWeekNumbers: true,
  };

  it.each([
    [new Date(2026, 8, 11), DayOfWeek.Sunday, FirstWeekOfYear.FirstFullWeek, '36'],
    [new Date(2026, 8, 11), DayOfWeek.Sunday, FirstWeekOfYear.FirstDay, '37'],
    [new Date(2026, 8, 11), DayOfWeek.Monday, FirstWeekOfYear.FirstFourDayWeek, '37'],
    [new Date(2026, 8, 11), DayOfWeek.Thursday, FirstWeekOfYear.FirstFullWeek, '37'],
    [new Date(2027, 0, 1), DayOfWeek.Sunday, FirstWeekOfYear.FirstFullWeek, '52'],
    [new Date(2027, 0, 1), DayOfWeek.Monday, FirstWeekOfYear.FirstFourDayWeek, '53'],
    [new Date(2026, 11, 31), DayOfWeek.Sunday, FirstWeekOfYear.FirstDay, '1'],
  ])(
    'shows the visible week number for %s with first day %s and first week %s',
    (navigatedDate, firstDayOfWeek, firstWeekOfYear, expected) => {
      const { getAllByRole } = render(
        <CalendarDayGrid
          {...gridProps}
          navigatedDate={navigatedDate}
          firstDayOfWeek={firstDayOfWeek}
          firstWeekOfYear={firstWeekOfYear}
          weeksToShow={1}
        />,
      );

      const headers = getAllByRole('rowheader');
      expect(headers).toHaveLength(1);
      expect(headers[0].textContent).toBe(expected);
      expect(headers[0].getAttribute('aria-label')).toBe(`Week number ${expected}`);
      expect(headers[0].getAttribute('title')).toBe(`Week number ${expected}`);
    },
  );

  it('hides transition week headers from assistive technology', () => {
    const { container, getAllByRole } = render(
      <CalendarDayGrid {...gridProps} navigatedDate={gridProps.selectedDate} weeksToShow={1} />,
    );

    const transitionHeaders = container.querySelectorAll('tr[role="presentation"] th[scope="row"]');
    expect(transitionHeaders).toHaveLength(2);
    transitionHeaders.forEach(header => expect(header.getAttribute('aria-hidden')).toBe('true'));
    expect(getAllByRole('rowheader').map(header => header.textContent)).toEqual(['36']);
  });

  it('numbers each visible row in a partial month independently', () => {
    const { getAllByRole } = render(
      <CalendarDayGrid {...gridProps} navigatedDate={gridProps.selectedDate} weeksToShow={3} />,
    );

    expect(getAllByRole('rowheader').map(header => header.textContent)).toEqual(['36', '37', '38']);
  });

  it.each([FirstWeekOfYear.FirstDay, FirstWeekOfYear.FirstFullWeek, FirstWeekOfYear.FirstFourDayWeek])(
    'preserves full-month week numbers with first week %s',
    firstWeekOfYear => {
      const { getAllByRole, rerender } = render(
        <CalendarDayGrid {...gridProps} navigatedDate={gridProps.selectedDate} firstWeekOfYear={firstWeekOfYear} />,
      );

      for (let firstDayOfWeek = DayOfWeek.Sunday; firstDayOfWeek <= DayOfWeek.Saturday; firstDayOfWeek++) {
        for (let month = 0; month < 12; month++) {
          const navigatedDate = new Date(2026, month, 15);
          rerender(
            <CalendarDayGrid
              {...gridProps}
              navigatedDate={navigatedDate}
              firstDayOfWeek={firstDayOfWeek}
              firstWeekOfYear={firstWeekOfYear}
            />,
          );
          const headers = getAllByRole('rowheader');
          expect(headers.map(header => header.textContent)).toEqual(
            getWeekNumbersInMonth(headers.length, firstDayOfWeek, firstWeekOfYear, navigatedDate).map(String),
          );
        }
      }
    },
  );

  isConformant({
    Component: CalendarDayGrid,
    displayName: 'CalendarDayGrid',
    requiredProps: {
      strings: defaultCalendarStrings,
      selectedDate: new Date('2020-09-18T21:06:52.856Z'),
      navigatedDate: new Date('2020-09-18T21:06:52.856Z'),
      dateRangeType: DateRangeType.Day,
      firstDayOfWeek: DayOfWeek.Sunday,
      firstWeekOfYear: FirstWeekOfYear.FirstFullWeek,
      dateTimeFormatter: {
        formatMonthDayYear: () => 'm/d/y',
        formatMonthYear: () => 'm/y',
        formatDay: () => 'd',
        formatMonth: () => 'm',
        formatYear: () => 'y',
      },
    },
    disabledTests: [
      'component-handles-classname',
      'exported-top-level',
      'has-top-level-file',
      // This component is not currently intended to handle a ref
      'component-handles-ref',
      'component-has-root-ref',
    ],
  });

  it('keeps day cells from expanding under external table cell padding', () => {
    const calendarStyles = styles({
      theme: getTheme(),
      dateRangeType: DateRangeType.Day,
    });

    expect(calendarStyles.dayCell).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          boxSizing: 'border-box',
          selectors: expect.objectContaining({
            '&&': { padding: 0 },
          }),
        }),
      ]),
    );
  });
});
