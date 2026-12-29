import * as React from 'react';
import { render, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Field } from '@fluentui/react-components';
import { isConformant } from '../../testing/isConformant';
import { TimePicker } from './TimePicker';
import type { TimePickerProps } from './TimePicker.types';

const dateAnchor = new Date('November 25, 2021 01:00:00');

describe('TimePicker', () => {
  // mock locale to make sure the test generates same result as browser, and not affected by the test runner's locale
  const originalToLocaleTimeString = Date.prototype.toLocaleTimeString;
  beforeAll(() => {
    // eslint-disable-next-line no-extend-native
    Date.prototype.toLocaleTimeString = function (locales?: string | string[], options?: Intl.DateTimeFormatOptions) {
      return originalToLocaleTimeString.call(this, locales ?? 'en-US', options);
    };
  });
  afterAll(() => {
    // eslint-disable-next-line no-extend-native
    Date.prototype.toLocaleTimeString = originalToLocaleTimeString;
  });

  isConformant({
    Component: TimePicker,
    displayName: 'TimePicker',
    primarySlot: 'input',
    testOptions: {
      'has-static-classnames': [
        {
          props: {
            open: true,
            // Portal messes with the classNames test, so rendering the listbox inline here
            inlinePopup: true,
          },
        },
      ],
      'consistent-callback-args': {
        legacyCallbacks: ['onOpenChange', 'onTimeChange'],
      },
    },
  });

  it('generates the formatted option', () => {
    const { getByRole, getAllByRole } = render(<TimePicker dateAnchor={dateAnchor} startHour={8} endHour={9} />);

    const input = getByRole('combobox');
    userEvent.click(input);
    const options = getAllByRole('option');
    expect(options.length).toBe(2);
    expect(options[0].textContent).toBe('8:00 AM');
    expect(options[1].textContent).toBe('8:30 AM');
  });

  it('generates the formatted option using formatDateToTimeString', () => {
    const { getByRole, getAllByRole } = render(
      <TimePicker dateAnchor={dateAnchor} formatDateToTimeString={() => 'custom'} />,
    );

    const input = getByRole('combobox');
    userEvent.click(input);
    expect(getAllByRole('option')[0].textContent).toBe('custom');
  });

  it('shows controlled time correctly', () => {
    const TestExample = () => {
      const [selectedTime, setSelectedTime] = React.useState<Date | null>(dateAnchor);
      const onTimeChange: TimePickerProps['onTimeChange'] = (_e, data) => setSelectedTime(data.selectedTime);
      return (
        <TimePicker dateAnchor={dateAnchor} increment={60} selectedTime={selectedTime} onTimeChange={onTimeChange} />
      );
    };

    const { getByRole, getAllByRole } = render(<TestExample />);

    const input = getByRole('combobox');
    userEvent.click(input);
    expect(getAllByRole('option')[1].getAttribute('aria-selected')).toBe('true'); // '1:00' is selected

    userEvent.click(getAllByRole('option')[10]);
    expect(getByRole('combobox').getAttribute('value')).toBe('10:00 AM');
  });

  it('when wrapped in Field, sets default aria-labelledby on chevron icon', () => {
    const { getByRole } = render(
      <Field label="Coffee time">
        <TimePicker />
      </Field>,
    );

    const chevronIcon = getByRole('button');
    expect(chevronIcon.getAttribute('aria-labelledby')).not.toBeNull();
  });

  describe('freeform', () => {
    const handleTimeSelect = jest.fn();

    const ControlledFreeFormExample = () => {
      const [selectedTime, setSelectedTime] = React.useState<Date | null>(dateAnchor);
      const onTimeChange: TimePickerProps['onTimeChange'] = (e, data) => {
        handleTimeSelect(e, data);
        setSelectedTime(data.selectedTime);
      };
      return (
        <TimePicker
          freeform
          dateAnchor={dateAnchor}
          startHour={10}
          selectedTime={selectedTime}
          onTimeChange={onTimeChange}
        />
      );
    };

    const UnControlledFreeFormExample = () => (
      <TimePicker freeform dateAnchor={dateAnchor} onTimeChange={handleTimeSelect} startHour={10} />
    );

    beforeEach(() => {
      handleTimeSelect.mockClear();
    });

    it.each`
      name              | Component
      ${'uncontrolled'} | ${UnControlledFreeFormExample}
      ${'controlled'}   | ${ControlledFreeFormExample}
    `(
      '$name - when input value is not prefix of any option, submit the value as selectedTime on Enter',
      ({ Component }) => {
        const { getByRole } = render(<Component />);
        const input = getByRole('combobox');
        userEvent.type(input, '111{enter}');
        expect(handleTimeSelect).toHaveBeenCalledTimes(1);
        expect(handleTimeSelect).toHaveBeenCalledWith(
          expect.anything(),
          expect.objectContaining({ selectedTime: null, selectedTimeText: '111', errorType: 'invalid-input' }),
        );
      },
    );

    it.each`
      name              | Component
      ${'uncontrolled'} | ${UnControlledFreeFormExample}
      ${'controlled'}   | ${ControlledFreeFormExample}
    `('$name - when input value is prefix of an option, select the option from dropdown on Enter', ({ Component }) => {
      const { getByRole } = render(<Component />);
      const input = getByRole('combobox');
      userEvent.type(input, '11:{enter}');
      expect(handleTimeSelect).toHaveBeenCalledTimes(1);
      expect(handleTimeSelect).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ selectedTimeText: '11:00 AM', errorType: undefined }),
      );
    });

    it.each`
      name              | Component
      ${'uncontrolled'} | ${UnControlledFreeFormExample}
      ${'controlled'}   | ${ControlledFreeFormExample}
    `('$name - trigger onTimeChange only when value change', ({ Component }) => {
      const { getByRole, getAllByRole } = render(<Component />);

      const input = getByRole('combobox');

      // Call onTimeChange when select an option
      userEvent.click(input);
      userEvent.click(getAllByRole('option')[1]);
      expect(handleTimeSelect).toHaveBeenCalledTimes(1);
      expect(handleTimeSelect).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ selectedTimeText: '10:30 AM' }),
      );
      handleTimeSelect.mockClear();

      // Do not call onTimeChange on Enter when the value remains the same
      fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });
      expect(handleTimeSelect).toHaveBeenCalledTimes(0);

      // Call onTimeChange on Enter when the value changes
      userEvent.type(input, '111{enter}');
      expect(handleTimeSelect).toHaveBeenCalledTimes(1);
      expect(handleTimeSelect).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ selectedTimeText: '10:30 AM111', errorType: 'invalid-input' }),
      );
    });

    it.each`
      name              | Component
      ${'uncontrolled'} | ${UnControlledFreeFormExample}
      ${'controlled'}   | ${ControlledFreeFormExample}
    `('$name - trigger onTimeChange on blur when value change', ({ Component }) => {
      const { getByRole } = render(<Component />);

      const input = getByRole('combobox');
      const expandIcon = getByRole('button');

      // Do not call onTimeChange when clicking dropdown icon
      userEvent.type(input, '111');
      userEvent.click(expandIcon);
      expect(handleTimeSelect).toHaveBeenCalledTimes(0);

      // Call onTimeChange on focus lose
      userEvent.tab();
      expect(handleTimeSelect).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ selectedTimeText: '111' }),
      );
    });
  });

  describe('freeform text that the user did not replace', () => {
    const onTimeChange = jest.fn();
    const format = (date: Date) =>
      `${`${date.getHours()}`.padStart(2, '0')}:${`${date.getMinutes()}`.padStart(2, '0')}`;

    const Example = ({ time = null, text = '' }: { time?: Date | null; text?: string }) => {
      const [selectedTime, setSelectedTime] = React.useState<Date | null>(time);
      const [value, setValue] = React.useState(text);
      return (
        <TimePicker
          freeform
          dateAnchor={dateAnchor}
          hourCycle="h23"
          formatDateToTimeString={format}
          selectedTime={selectedTime}
          value={value}
          onInput={(e: React.ChangeEvent<HTMLInputElement>) => setValue(e.target.value)}
          onTimeChange={(_, data) => {
            onTimeChange(data.selectedTime && format(data.selectedTime));
            setSelectedTime(data.selectedTime);
            setValue(data.selectedTimeText ?? '');
          }}
        />
      );
    };
    const stored = (hours: number, minutes: number) => {
      const time = new Date(dateAnchor);
      time.setHours(hours, minutes, 0, 0);
      return { time, text: format(time) };
    };
    // `skipClick`, because a click would close the open list
    const type = (input: Element, text: string) =>
      userEvent.type(input, `{selectall}{del}${text}`, { skipClick: true });

    beforeEach(() => {
      onTimeChange.mockClear();
    });

    it.each`
      name                              | start             | typed        | reopen   | text       | time
      ${'an empty field, only opened'}  | ${{}}             | ${undefined} | ${false} | ${''}      | ${null}
      ${'a time without an option'}     | ${stored(9, 20)}  | ${undefined} | ${false} | ${'09:20'} | ${'09:20'}
      ${'a time with an option'}        | ${stored(10, 30)} | ${undefined} | ${false} | ${'10:30'} | ${'10:30'}
      ${'deleted text'}                 | ${stored(10, 30)} | ${''}        | ${false} | ${''}      | ${null}
      ${'deleted text, reopened'}       | ${stored(10, 30)} | ${''}        | ${true}  | ${''}      | ${null}
      ${'typed text without an option'} | ${{}}             | ${'9:20'}    | ${false} | ${'9:20'}  | ${'09:20'}
      ${'typed text, reopened'}         | ${stored(7, 30)}  | ${'9:20'}    | ${true}  | ${'9:20'}  | ${'09:20'}
    `('$name - is kept on Enter and Tab', ({ start, typed, reopen, text, time }) => {
      ['{enter}', 'Tab'].forEach(key => {
        onTimeChange.mockClear();
        const { getByRole, rerender, unmount } = render(<Example {...start} />);
        const input = getByRole('combobox') as HTMLInputElement;
        userEvent.click(input);
        if (typed !== undefined) {
          type(input, typed);
        }
        if (reopen) {
          userEvent.keyboard('{esc}');
          userEvent.click(input);
        }
        rerender(<Example {...start} />);
        expect(input.getAttribute('aria-expanded')).toBe('true');

        if (key === 'Tab') {
          userEvent.tab();
        } else {
          userEvent.keyboard(key);
        }

        expect(input.value).toBe(text);
        expect(onTimeChange.mock.calls).toEqual([[time]]);
        unmount();
      });
    });

    it.each`
      name                                    | start             | typed   | text
      ${'an empty field'}                     | ${{}}             | ${'11'} | ${'11:00'}
      ${'a field with another selected time'} | ${stored(10, 30)} | ${'10'} | ${'10:00'}
    `('selects the first option that starts with the text after reopening $name', ({ start, typed, text }) => {
      const { getByRole } = render(<Example {...start} />);
      const input = getByRole('combobox') as HTMLInputElement;
      userEvent.click(input);
      type(input, typed);
      userEvent.keyboard('{esc}');
      userEvent.click(input);

      userEvent.keyboard('{enter}');

      expect(input.value).toBe(text);
      expect(onTimeChange.mock.calls).toEqual([[text]]);
    });

    it('stays empty on Tab after the clear button is clicked with the list open', () => {
      const { getByRole, getByText } = render(
        <TimePicker
          freeform
          clearable
          clearIcon={{ children: 'CLEAR BUTTON' }}
          dateAnchor={dateAnchor}
          onTimeChange={(_, data) => onTimeChange(data.selectedTime)}
        />,
      );
      const input = getByRole('combobox') as HTMLInputElement;
      userEvent.click(input);
      userEvent.click(getByRole('option', { name: '10:30 AM' }));
      userEvent.click(input);
      onTimeChange.mockClear();

      userEvent.click(getByText('CLEAR BUTTON'));
      userEvent.tab();

      expect(input.value).toBe('');
      expect(onTimeChange.mock.calls).toEqual([[null]]);
    });

    it.each(['combobox', 'button'])(
      'stays empty when a click on the %s opens the list after the app refused to open it with ArrowDown',
      role => {
        const NoKeys = () => {
          const [open, setOpen] = React.useState(false);
          return (
            <TimePicker
              freeform
              dateAnchor={dateAnchor}
              open={open}
              onOpenChange={(e, data) => setOpen(data.open && e.type !== 'keydown')}
              onTimeChange={(_, data) => onTimeChange(data.selectedTime)}
            />
          );
        };
        const { getByRole } = render(<NoKeys />);
        const input = getByRole('combobox') as HTMLInputElement;
        userEvent.tab();
        userEvent.keyboard('{arrowdown}');
        expect(input.getAttribute('aria-expanded')).toBe('false');

        userEvent.click(getByRole(role));
        expect(input.getAttribute('aria-expanded')).toBe('true');
        userEvent.keyboard('{enter}');

        expect(input.value).toBe('');
        expect(onTimeChange).not.toHaveBeenCalled();
      },
    );

    it.each`
      name                                   | keys                        | text
      ${'ArrowDown'}                         | ${'{arrowdown}'}            | ${'00:00'}
      ${'ArrowDown twice'}                   | ${'{arrowdown}{arrowdown}'} | ${'00:30'}
      ${'End'}                               | ${'{end}'}                  | ${'23:30'}
      ${'PageDown'}                          | ${'{pagedown}'}             | ${'05:00'}
      ${'opening with ArrowDown'}            | ${'{esc}{arrowdown}'}       | ${'00:00'}
      ${'a text that an option starts with'} | ${'11'}                     | ${'11:00'}
    `('selects the option that the user reaches with $name', ({ keys, text }) => {
      const { getByRole, rerender } = render(<Example />);
      const input = getByRole('combobox') as HTMLInputElement;
      userEvent.click(input);
      userEvent.keyboard(keys);
      rerender(<Example />);

      userEvent.keyboard('{enter}');

      expect(input.value).toBe(text);
      expect(onTimeChange.mock.calls).toEqual([[text]]);
    });
  });

  it('supports clearing its value', () => {
    const { getByRole, getByText } = render(<TimePicker clearable clearIcon={{ children: 'CLEAR BUTTON' }} />);

    const combobox = getByRole('combobox');
    const clearButton = getByText('CLEAR BUTTON');

    userEvent.type(combobox, '11:{enter}');
    expect(combobox.getAttribute('value')).toBe('11:00 AM');

    userEvent.click(clearButton);
    expect(combobox.getAttribute('value')).toBe('');
  });
});
