import * as React from 'react';
import { WeeklyDayPicker } from './WeeklyDayPicker';
import { resetIds } from '@fluentui/utilities';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DayOfWeek } from '@fluentui/date-time-utilities';
import { defaultWeeklyDayPickerStrings } from './defaults';
import { isConformant } from '../../common/isConformant';

describe('WeeklyDayPicker', () => {
  beforeEach(() => {
    resetIds();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useFakeTimers();
  });

  it('renders default WeeklyDayPicker correctly', () => {
    const { container } = render(
      <WeeklyDayPicker strings={defaultWeeklyDayPickerStrings} today={new Date('Jan 1 2019')} />,
    );

    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders WeeklyDayPicker with FirstDayOfWeek=Wednesday correctly', () => {
    const { container } = render(
      <WeeklyDayPicker
        strings={defaultWeeklyDayPickerStrings}
        firstDayOfWeek={DayOfWeek.Friday}
        today={new Date('Jan 1 2019')}
      />,
    );
    expect(container.firstChild).toMatchSnapshot();
  });

  it('updates collapsed week numbers during next and previous navigation across a month and year', () => {
    const { getAllByRole, getByRole } = render(
      <WeeklyDayPicker strings={defaultWeeklyDayPickerStrings} today={new Date(2026, 11, 23)} showWeekNumbers />,
    );
    const expectWeekNumber = (expected: string) => {
      expect(getAllByRole('rowheader').map(header => header.textContent)).toEqual([expected]);
    };

    expectWeekNumber('52');
    userEvent.click(getByRole('button', { name: /^Next week/ }));
    expectWeekNumber('1');
    userEvent.click(getByRole('button', { name: /^Next week/ }));
    expectWeekNumber('2');
    userEvent.click(getByRole('button', { name: /^Previous week/ }));
    expectWeekNumber('1');
    userEvent.click(getByRole('button', { name: /^Previous week/ }));
    expectWeekNumber('52');
  });

  isConformant({
    Component: WeeklyDayPicker,
    displayName: 'WeeklyDayPicker',
    // Problem: Doesn’t handle ref.
    // Solution: Add a ref to the root element.
    disabledTests: ['component-handles-ref', 'component-has-root-ref'],
  });
});
