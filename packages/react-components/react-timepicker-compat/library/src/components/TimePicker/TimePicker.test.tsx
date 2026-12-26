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

  describe('with a range past midnight', () => {
    const pick = (result: ReturnType<typeof render>, text: string) => {
      userEvent.click(result.getByRole('combobox'));
      userEvent.click(result.getByText(text));
    };

    it('keeps a controlled time after midnight and its day', () => {
      const onTimeChange = jest.fn();
      const Example = () => {
        const [selectedTime, setSelectedTime] = React.useState<Date | null>(new Date('November 25, 2021 23:00:00'));
        return (
          <TimePicker
            startHour={22}
            endHour={2}
            selectedTime={selectedTime}
            onTimeChange={(_, data) => {
              onTimeChange(data.selectedTime);
              setSelectedTime(data.selectedTime);
            }}
          />
        );
      };
      const result = render(<Example />);

      pick(result, '12:30 AM');
      expect(onTimeChange).toHaveBeenLastCalledWith(new Date('November 26, 2021 00:30:00'));
      expect(result.getByRole('combobox').getAttribute('value')).toBe('12:30 AM');

      pick(result, '1:00 AM');
      expect(onTimeChange).toHaveBeenLastCalledWith(new Date('November 26, 2021 01:00:00'));

      pick(result, '10:30 PM');
      expect(onTimeChange).toHaveBeenLastCalledWith(new Date('November 25, 2021 22:30:00'));
    });

    it('selects the option of a default time after midnight', () => {
      const { getByRole } = render(
        <TimePicker startHour={22} endHour={2} defaultSelectedTime={new Date('November 26, 2021 00:30:00')} />,
      );
      userEvent.click(getByRole('combobox'));
      expect(getByRole('option', { name: '12:30 AM' }).getAttribute('aria-selected')).toBe('true');
    });

    it('starts on the day of the dateAnchor', () => {
      const onTimeChange = jest.fn();
      const result = render(
        <TimePicker
          startHour={22}
          endHour={2}
          dateAnchor={dateAnchor}
          onTimeChange={(_, data) => onTimeChange(data.selectedTime)}
        />,
      );

      // It is 1 AM on November 25
      pick(result, '10:00 PM');
      expect(onTimeChange).toHaveBeenLastCalledWith(new Date('November 25, 2021 22:00:00'));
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
