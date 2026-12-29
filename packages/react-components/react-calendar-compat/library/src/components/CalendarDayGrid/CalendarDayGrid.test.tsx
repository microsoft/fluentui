import * as React from 'react';
import { render, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CalendarDayGrid } from './CalendarDayGrid';
import { isConformant } from '../../testing/isConformant';
import { DEFAULT_CALENDAR_STRINGS, DayOfWeek, DateRangeType, FirstWeekOfYear } from '../../utils';
import type { CalendarDayGridProps } from './CalendarDayGrid.types';

const defaultProps: CalendarDayGridProps = {
  strings: DEFAULT_CALENDAR_STRINGS,
  selectedDate: new Date(2020, 8, 18),
  navigatedDate: new Date(2020, 8, 18),
  dateRangeType: DateRangeType.Day,
  firstDayOfWeek: DayOfWeek.Sunday,
  firstWeekOfYear: FirstWeekOfYear.FirstFullWeek,
  onNavigateDate: jest.fn(),
  dateTimeFormatter: {
    formatMonthDayYear: () => 'm/d/y',
    formatMonthYear: () => 'm/y',
    formatDay: () => 'd',
    formatMonth: () => 'm',
    formatYear: () => 'y',
  },
};

/**
 * Finds a day cell (`<td>`) in the grid by its date's aria-label.
 * The aria-label on the button inside the cell follows the format: "day, month, year"
 */
function findDayCellByLabel(container: HTMLElement, day: number, month: string, year: number): HTMLElement {
  const button = container.querySelector(`button[aria-label="${day}, ${month}, ${year}"]`);
  return button?.closest('td') as HTMLElement;
}

describe('CalendarDayGrid', () => {
  isConformant({
    Component: CalendarDayGrid,
    displayName: 'CalendarDayGrid',
    requiredProps: defaultProps,
    disabledTests: [
      'component-handles-classname',
      'exported-top-level',
      'has-top-level-file',
      // This component is not currently intended to handle a ref
      'component-handles-ref',
      'component-has-root-ref',
      // This test doesn't apply for compat components that are closer to their v8 counterpart
      'consistent-callback-args',
      // Some classnames are applied conditionally
      'component-has-static-classnames-object',
    ],
  });

  describe('selecting with the keyboard', () => {
    it.each([
      ['Enter', '{Enter}'],
      ['Space', ' '],
    ])('selects the focused day with %s', (_, keys) => {
      const onSelectDate = jest.fn();
      const { container } = render(<CalendarDayGrid {...defaultProps} onSelectDate={onSelectDate} />);
      findDayCellByLabel(container, 22, 'September', 2020).focus();

      userEvent.keyboard(keys);

      expect(onSelectDate).toHaveBeenCalledTimes(1);
      expect(onSelectDate.mock.calls[0][0]).toEqual(new Date(2020, 8, 22));
    });

    it.each([
      ['Enter', '{Enter}'],
      ['Space', ' '],
    ])('selects the same dates with %s as with a click', (_, keys) => {
      const onSelectDate = jest.fn();
      const onNavigateDate = jest.fn();
      const { container } = render(
        <CalendarDayGrid
          {...defaultProps}
          dateRangeType={DateRangeType.Week}
          maxDate={new Date(2020, 8, 24)}
          restrictedDates={[new Date(2020, 8, 21)]}
          onSelectDate={onSelectDate}
          onNavigateDate={onNavigateDate}
        />,
      );
      const day = findDayCellByLabel(container, 22, 'September', 2020);
      userEvent.click(day);
      day.focus();
      userEvent.keyboard(keys);

      expect(onSelectDate).toHaveBeenCalledTimes(2);
      expect(onSelectDate.mock.calls[0][1]).toEqual([20, 22, 23, 24].map(date => new Date(2020, 8, date)));
      expect(onSelectDate.mock.calls[1]).toEqual(onSelectDate.mock.calls[0]);
      expect(onNavigateDate.mock.calls[1]).toEqual(onNavigateDate.mock.calls[0]);
    });

    it.each([
      ['Enter', '{Enter}'],
      ['Space', ' '],
    ])('does not select a disabled day with %s', (_, keys) => {
      const onSelectDate = jest.fn();
      const { container } = render(
        <CalendarDayGrid {...defaultProps} maxDate={new Date(2020, 8, 10)} onSelectDate={onSelectDate} />,
      );
      findDayCellByLabel(container, 18, 'September', 2020).focus();

      userEvent.keyboard(keys);

      expect(onSelectDate).not.toHaveBeenCalled();
    });

    it.each([
      ['a day', undefined],
      ['a disabled day', new Date(2020, 8, 10)],
    ])('does not scroll the page with Space on %s', (_, maxDate) => {
      const { container } = render(<CalendarDayGrid {...defaultProps} maxDate={maxDate} />);

      const notPrevented = fireEvent.keyDown(findDayCellByLabel(container, 18, 'September', 2020), { key: ' ' });

      expect(notPrevented).toBe(false);
    });
  });

  describe('arrow key navigation', () => {
    it('should not call onNavigateDate when arrowing right within the current month view', () => {
      // September 18, 2020 is a Friday — arrowing right goes to Saturday the 19th (same row, same month)
      const onNavigateDate = jest.fn();
      const { container } = render(<CalendarDayGrid {...defaultProps} onNavigateDate={onNavigateDate} />);

      const dayCell = findDayCellByLabel(container, 18, 'September', 2020);
      expect(dayCell).toBeTruthy();

      fireEvent.keyDown(dayCell, { key: 'ArrowRight' });
      expect(onNavigateDate).not.toHaveBeenCalled();
    });

    it('should not call onNavigateDate when arrowing right from the end of a row to the next row', () => {
      // September 5, 2020 is a Saturday (end of row). Arrowing right should wrap to Sunday the 6th
      // (beginning of next row).
      const onNavigateDate = jest.fn();
      const navigatedDate = new Date(2020, 8, 5);
      const { container } = render(
        <CalendarDayGrid {...defaultProps} navigatedDate={navigatedDate} onNavigateDate={onNavigateDate} />,
      );

      const dayCell = findDayCellByLabel(container, 5, 'September', 2020);
      expect(dayCell).toBeTruthy();

      fireEvent.keyDown(dayCell, { key: 'ArrowRight' });
      expect(onNavigateDate).not.toHaveBeenCalled();
    });

    it('should not call onNavigateDate when arrowing left from the beginning of a row to the previous row', () => {
      // September 6, 2020 is a Sunday (beginning of row). Arrowing left should wrap to Saturday the 5th
      // (end of previous row).
      const onNavigateDate = jest.fn();
      const navigatedDate = new Date(2020, 8, 6);
      const { container } = render(
        <CalendarDayGrid {...defaultProps} navigatedDate={navigatedDate} onNavigateDate={onNavigateDate} />,
      );

      const dayCell = findDayCellByLabel(container, 6, 'September', 2020);
      expect(dayCell).toBeTruthy();

      fireEvent.keyDown(dayCell, { key: 'ArrowLeft' });
      expect(onNavigateDate).not.toHaveBeenCalled();
    });

    it('should not call onNavigateDate when arrowing left within the current month view', () => {
      // September 18, 2020 is a Friday — arrowing left goes to Thursday the 17th (same row, same month)
      const onNavigateDate = jest.fn();
      const { container } = render(<CalendarDayGrid {...defaultProps} onNavigateDate={onNavigateDate} />);

      const dayCell = findDayCellByLabel(container, 18, 'September', 2020);
      fireEvent.keyDown(dayCell, { key: 'ArrowLeft' });
      expect(onNavigateDate).not.toHaveBeenCalled();
    });

    it('should not call onNavigateDate when arrowing down within the current month view', () => {
      // September 18 → September 25 (same column, next row, same month)
      const onNavigateDate = jest.fn();
      const { container } = render(<CalendarDayGrid {...defaultProps} onNavigateDate={onNavigateDate} />);

      const dayCell = findDayCellByLabel(container, 18, 'September', 2020);
      fireEvent.keyDown(dayCell, { key: 'ArrowDown' });
      expect(onNavigateDate).not.toHaveBeenCalled();
    });

    it('should call onNavigateDate when arrowing up past the beginning of the month view', () => {
      // September 1, 2020 is in the first visible row. Arrowing up goes to August 25 (transition row).
      const onNavigateDate = jest.fn();
      const navigatedDate = new Date(2020, 8, 1);
      const { container } = render(
        <CalendarDayGrid {...defaultProps} navigatedDate={navigatedDate} onNavigateDate={onNavigateDate} />,
      );

      const dayCell = findDayCellByLabel(container, 1, 'September', 2020);
      expect(dayCell).toBeTruthy();

      fireEvent.keyDown(dayCell, { key: 'ArrowUp' });
      expect(onNavigateDate).toHaveBeenCalledTimes(1);
      // Should navigate to August 25, 2020
      const navigatedTo = onNavigateDate.mock.calls[0][0] as Date;
      expect(navigatedTo.getMonth()).toBe(7); // August (0-indexed)
      expect(navigatedTo.getDate()).toBe(25);
    });

    it('should call onNavigateDate when arrowing down past the end of the month view', () => {
      // September 30, 2020 is in the last visible row. Arrowing down goes to October 7 (transition row).
      const onNavigateDate = jest.fn();
      const navigatedDate = new Date(2020, 8, 30);
      const { container } = render(
        <CalendarDayGrid {...defaultProps} navigatedDate={navigatedDate} onNavigateDate={onNavigateDate} />,
      );

      const dayCell = findDayCellByLabel(container, 30, 'September', 2020);
      expect(dayCell).toBeTruthy();

      fireEvent.keyDown(dayCell, { key: 'ArrowDown' });
      expect(onNavigateDate).toHaveBeenCalledTimes(1);
      const navigatedTo = onNavigateDate.mock.calls[0][0] as Date;
      expect(navigatedTo.getMonth()).toBe(9); // October (0-indexed)
      expect(navigatedTo.getDate()).toBe(7);
    });
  });

  describe('week-row DOM element identity across month navigation', () => {
    it('reuses the same <tr> DOM elements when navigating between months', () => {
      // Regression test: a `key` on the <tr> inside CalendarGridRow that encoded the week's
      // first-day date string caused React to unmount+remount the <tr> on every navigation.
      // This detached the element from the Web Animations API handle held by Slide.In,
      // making slide-in replay silently target a stale disconnected node.
      //
      // Without that key, React reuses the same <tr> DOM element across navigations —
      // animations remain connected and can be replayed.
      const { container, rerender } = render(<CalendarDayGrid {...defaultProps} />);
      const tbody = container.querySelector('tbody')!;

      // Only the persistent week rows must keep their DOM identity — they are what `Slide.In`
      // replays against on navigation. The first/last transition (filler) rows are intentionally
      // remounted when they start or stop animating (their `DirectionalSlideOut` wrapper mounts
      // only for the matching navigation direction), so they are excluded here.
      const getWeekRows = () => Array.from(tbody.querySelectorAll('tr.fui-CalendarDayGrid__weekRow'));
      const rowsBefore = getWeekRows();
      expect(rowsBefore.length).toBeGreaterThan(0);

      // Navigate to October 2020.
      rerender(<CalendarDayGrid {...defaultProps} navigatedDate={new Date(2020, 9, 1)} />);

      const rowsAfter = getWeekRows();

      // Every week row present in both months must be the same DOM node — not a new element.
      const sharedCount = Math.min(rowsBefore.length, rowsAfter.length);
      for (let i = 0; i < sharedCount; i++) {
        expect(rowsAfter[i]).toBe(rowsBefore[i]);
      }
    });
  });

  // Motion-component wrappers (DirectionalSlide, Fade.In) must remain transparent —
  // table semantics require <tr> to be a direct child of <tbody> and <th>/<td>
  // to be direct children of <tr>. Any wrapper element would break a11y and CSS.
  describe('motion wrappers preserve table structure', () => {
    it('renders week rows as direct children of <tbody>', () => {
      const { container } = render(<CalendarDayGrid {...defaultProps} />);
      const tbody = container.querySelector('tbody');
      expect(tbody).not.toBeNull();
      Array.from(tbody!.children).forEach(child => {
        expect(child.tagName).toBe('TR');
      });
    });

    it('renders weekday label cells as direct children of the header <tr>', () => {
      const { container } = render(<CalendarDayGrid {...defaultProps} />);
      // The header row contains the weekday label <th> cells (Sun, Mon, …)
      const headerCells = container.querySelectorAll('th[scope="col"]');
      expect(headerCells.length).toBeGreaterThan(0);
      headerCells.forEach(cell => {
        expect(cell.parentElement?.tagName).toBe('TR');
      });
    });
  });
});
