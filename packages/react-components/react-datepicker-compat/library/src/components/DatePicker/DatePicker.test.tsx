import * as React from 'react';
import type { RenderResult } from '@testing-library/react';
import { fireEvent, render } from '@testing-library/react';
import { renderHook } from '@testing-library/react-hooks';
import { DEFAULT_DATE_FORMATTING, DayOfWeek, FirstWeekOfYear } from '@fluentui/react-calendar-compat';
import { DatePicker } from './DatePicker';
import { defaultDatePickerStrings } from './defaults';
import { useDatePicker_unstable } from './useDatePicker';
import { isConformant } from '../../testing/isConformant';
import { datePickerClassNames } from './useDatePickerStyles.styles';
import { resetIdsForTests, useIsomorphicLayoutEffect } from '@fluentui/react-utilities';

// testing-library's queryByRole function doesn't look inside portals
function queryByRoleDialog(result: RenderResult) {
  const dialogs = result.baseElement.querySelectorAll('*[role="dialog"]');
  if (!dialogs?.length) {
    return null;
  } else {
    expect(dialogs.length).toBe(1);
    return dialogs.item(0) as HTMLElement;
  }
}

const getDatepickerPopupElement = (result: RenderResult) => {
  fireEvent.click(result.getByRole('combobox'));
  const dialog = queryByRoleDialog(result);
  expect(dialog).not.toBeNull();
  return dialog!;
};

const ControlledDatePicker = (props: Partial<React.ComponentProps<typeof DatePicker>>) => {
  const [value, setValue] = React.useState<Date | null>(null);

  return (
    <DatePicker
      value={value}
      allowTextInput
      formatDate={date => {
        props.formatDate?.();
        return !date ? '' : date.getDate() + '/' + (date.getMonth() + 1) + '/' + (date.getFullYear() % 100);
      }}
      onSelectDate={date => {
        props.onSelectDate?.(date);
        date !== undefined && setValue(date);
      }}
    />
  );
};

describe('DatePicker', () => {
  beforeEach(() => {
    resetIdsForTests();
  });

  isConformant({
    Component: DatePicker,
    displayName: 'DatePicker',
    // component-has-root-ref is disabled because the root is an Input component, the conformance test thinks the
    // wrapper is the root, not the input itself. This is a bug in the conformance test.
    disabledTests: ['consistent-callback-args', 'component-has-root-ref'],
    testOptions: {
      'has-static-classnames': [
        {
          props: {},
          expectedClassNames: {
            root: datePickerClassNames.root,
            popupSurface: datePickerClassNames.popupSurface,
            calendar: datePickerClassNames.calendar,
          },
          getPortalElement: getDatepickerPopupElement,
        },
      ],
    },
  });

  it('can add an id to the container', () => {
    const result = render(<DatePicker id="test-id" />);
    expect(result.container.querySelector('#test-id')).not.toBeNull();
  });

  it('should not render popup when it is not open', () => {
    const result = render(<DatePicker />);
    expect(result).toMatchSnapshot();
  });

  it('renders a normal input when allowTextInput is true', () => {
    const result = render(<DatePicker allowTextInput />);
    expect(result.getByRole('combobox').getAttribute('readonly')).toBeNull();
  });

  it('renders a readonly input when allowTextInput is false', () => {
    const result = render(<DatePicker />);
    expect(result.getByRole('combobox').getAttribute('readonly')).not.toBeNull();
  });

  it('should call onSelectDate even when required input is empty when allowTextInput is true', () => {
    const onSelectDate = jest.fn();
    const result = render(<DatePicker required allowTextInput onSelectDate={onSelectDate} />);
    const input = result.getByRole('combobox');

    fireEvent.change(input, { target: { value: 'Jan 1 2030' } });
    fireEvent.blur(input);

    fireEvent.change(input, { target: { value: '' } });
    fireEvent.blur(input);

    expect(onSelectDate).toHaveBeenCalledTimes(2);
  });

  it('should call onSelectDate only once when allowTextInput is true and popup is used to select the value', () => {
    const onSelectDate = jest.fn();
    const result = render(<DatePicker allowTextInput onSelectDate={onSelectDate} />);

    fireEvent.click(result.getByRole('combobox'));
    result.getAllByRole('gridcell')[10].click();

    expect(onSelectDate).toHaveBeenCalledTimes(1);
  });

  it('should set "Calendar" as the Callout\'s aria-label', () => {
    const result = render(<DatePicker />);
    const input = result.getByRole('combobox');

    fireEvent.click(input);
    fireEvent.blur(input);

    expect(result.getByRole('dialog').getAttribute('aria-label')).toBe('Calendar');
  });

  it('should reflect the correct date in the input field when selecting a value', () => {
    const today = new Date('January 15, 2020');
    const initiallySelectedDate = new Date('January 10, 2020');
    const result = render(<DatePicker allowTextInput today={today} initialPickerDate={initiallySelectedDate} />);

    const input = result.getByRole('combobox');

    fireEvent.click(input);
    fireEvent.click(result.getByText('15'));

    expect(input.getAttribute('value')).toBe('Wed Jan 15 2020');
  });

  it('reflects the correct date in the input field when selecting a value and a different format is given', () => {
    const today = new Date('January 15, 2020');
    const initiallySelectedDate = new Date('January 10, 2020');
    const onFormatDate = (date?: Date): string => {
      return date ? date.getDate() + '/' + (date.getMonth() + 1) + '/' + (date.getFullYear() % 100) : '';
    };

    const result = render(
      <DatePicker
        allowTextInput={true}
        today={today}
        formatDate={onFormatDate}
        initialPickerDate={initiallySelectedDate}
      />,
    );
    const input = result.getByRole('combobox');

    fireEvent.click(input);
    fireEvent.click(result.getByText('15'));

    expect(input.getAttribute('value')).toBe('15/1/20');
  });

  it('calls onSelectDate when controlled', () => {
    const onSelectDate = jest.fn();
    const result = render(<ControlledDatePicker onSelectDate={onSelectDate} />);

    fireEvent.click(result.getByRole('combobox'));
    result.getAllByRole('gridcell')[10].click();

    expect(onSelectDate).toHaveBeenCalledTimes(1);
  });

  it('calls onSelectDate and formatDate when controlled', () => {
    const onSelectDate = jest.fn();
    const formatDate = jest.fn();
    const result = render(<ControlledDatePicker formatDate={formatDate} onSelectDate={onSelectDate} />);

    fireEvent.click(result.getByRole('combobox'));
    result.getAllByRole('gridcell')[10].click();

    expect(onSelectDate).toHaveBeenCalledTimes(1);
    expect(formatDate).toHaveBeenCalledTimes(1);
  });
});

describe('DatePicker DOM attributes', () => {
  it('does not render component props as DOM attributes', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const date = new Date(2026, 0, 15);
    const { container, getByRole } = render(
      <DatePicker
        allFocusable
        allowTextInput
        borderless
        calendar={{ className: 'custom-calendar' }}
        dateTimeFormatter={DEFAULT_DATE_FORMATTING}
        disableAutoFocus
        firstDayOfWeek={DayOfWeek.Monday}
        firstWeekOfYear={FirstWeekOfYear.FirstFullWeek}
        formatDate={() => 'formatted'}
        highlightCurrentMonth
        highlightSelectedMonth
        initialPickerDate={date}
        inlinePopup
        isMonthPickerVisible
        maxDate={date}
        minDate={date}
        mountNode={{ className: 'custom-mount-node' }}
        onOpenChange={jest.fn()}
        onSelectDate={jest.fn()}
        onValidationResult={jest.fn()}
        open
        openOnClick
        parseDateFromString={() => date}
        popupSurface={{ className: 'custom-popup-surface' }}
        positioning={{ position: 'below', align: 'start' }}
        showCloseButton
        showGoToToday
        showMonthPickerAsOverlay
        showWeekNumbers
        strings={defaultDatePickerStrings}
        today={date}
        underlined
        value={date}
      />,
    );

    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
    expect((container.firstElementChild as HTMLElement).getAttributeNames().sort()).toEqual(['class']);
    expect(getByRole('combobox').getAttributeNames().sort()).toEqual([
      'aria-controls',
      'aria-expanded',
      'aria-haspopup',
      'class',
      'id',
      'role',
      'type',
      'value',
    ]);
  });

  it('does not forward its own props from the hook to the root Input', () => {
    const { result } = renderHook(() =>
      useDatePicker_unstable(
        {
          calendar: { className: 'custom-calendar' },
          open: true,
          placeholder: 'p',
          popupSurface: { className: 'custom-popup-surface' },
          positioning: { position: 'below', align: 'start' },
        },
        React.createRef(),
      ),
    );

    expect(result.current.root.placeholder).toBe('p');
    expect(result.current.calendar.className).toBe('custom-calendar');
    expect(result.current.popupSurface?.className).toBe('custom-popup-surface');
    expect(result.current.root).not.toHaveProperty('calendar');
    expect(result.current.root).not.toHaveProperty('open');
    expect(result.current.root).not.toHaveProperty('popupSurface');
    expect(result.current.root).not.toHaveProperty('positioning');
  });
});

describe('DatePicker text', () => {
  it('keeps text that is entered before the effects of the DatePicker run', () => {
    // Layout effects run before effects
    const EnterText = () => {
      useIsomorphicLayoutEffect(() => {
        fireEvent.change(document.querySelector('input')!, { target: { value: 'next week' } });
      }, []);
      return null;
    };

    const result = render(
      <>
        <DatePicker allowTextInput />
        <EnterText />
      </>,
    );

    expect((result.getByRole('combobox') as HTMLInputElement).value).toBe('next week');
  });

  it('keeps the date without a value prop when formatDate changes, until it is cleared', () => {
    // A new function on every render, as an inline formatDate is
    const getDatePicker = () => (
      <DatePicker allowTextInput formatDate={date => (date ? String(date.getFullYear()) : '')} />
    );
    const result = render(getDatePicker());
    const input = result.getByRole('combobox') as HTMLInputElement;

    fireEvent.change(input, { target: { value: 'Jan 15 2026' } });
    fireEvent.blur(input);
    result.rerender(getDatePicker());
    expect(input.value).toBe('2026');

    fireEvent.change(input, { target: { value: '' } });
    fireEvent.blur(input);
    result.rerender(getDatePicker());
    expect(input.value).toBe('');
  });

  it.each([
    ['value', () => ({ value: new Date(2026, 0, 15) })],
    ['no value', () => ({})],
  ])('keeps text that is being typed when it renders with an inline formatDate and %s', (_, getProps) => {
    const getDatePicker = () => (
      <DatePicker allowTextInput formatDate={date => (date ? String(date.getFullYear()) : '')} {...getProps()} />
    );
    const result = render(getDatePicker());
    const input = result.getByRole('combobox') as HTMLInputElement;

    fireEvent.change(input, { target: { value: 'Jan' } });
    result.rerender(getDatePicker());
    expect(input.value).toBe('Jan');
  });

  it('follows a value prop that is undefined at first or later', () => {
    const result = render(<DatePicker allowTextInput />);
    const input = result.getByRole('combobox') as HTMLInputElement;
    const value = new Date(2026, 0, 15);

    result.rerender(<DatePicker allowTextInput value={value} />);
    expect(input.value).toBe(value.toDateString());

    // An inline formatDate, so the text is written again
    result.rerender(<DatePicker allowTextInput value={value} formatDate={date => String(date?.getFullYear())} />);
    expect(input.value).toBe('2026');

    result.rerender(<DatePicker allowTextInput value={undefined} />);
    expect(input.value).toBe('');
  });

  it('clears a date without a value prop when value becomes null', () => {
    const result = render(<DatePicker allowTextInput />);
    const input = result.getByRole('combobox') as HTMLInputElement;

    fireEvent.change(input, { target: { value: 'Jan 15 2026' } });
    fireEvent.blur(input);
    expect(input.value).toBe(new Date(2026, 0, 15).toDateString());

    result.rerender(<DatePicker allowTextInput value={null} />);
    expect(input.value).toBe('');
  });

  it('shows the new format of an inline formatDate that reads a setting', () => {
    const setting = { current: 'en-US' };
    const value = new Date(2026, 0, 15);
    const getDatePicker = () => (
      <DatePicker value={value} formatDate={date => date?.toLocaleDateString(setting.current) ?? ''} />
    );
    const result = render(getDatePicker());
    const input = result.getByRole('combobox') as HTMLInputElement;
    expect(input.value).toBe(value.toLocaleDateString('en-US'));

    setting.current = 'de-DE';
    result.rerender(getDatePicker());
    expect(input.value).toBe(value.toLocaleDateString('de-DE'));
  });

  it('selects a date again that was cleared', () => {
    const onSelectDate = jest.fn();
    const onValidationResult = jest.fn();
    const result = render(
      <DatePicker allowTextInput required onSelectDate={onSelectDate} onValidationResult={onValidationResult} />,
    );
    const input = result.getByRole('combobox');
    const enter = (value: string) => {
      fireEvent.change(input, { target: { value } });
      fireEvent.blur(input);
    };

    const text = new Date(2026, 0, 15).toDateString();
    enter(text);
    enter('');
    expect(onSelectDate).toHaveBeenLastCalledWith(null);
    expect(onValidationResult).toHaveBeenLastCalledWith({ error: 'required-input' });

    enter(text);
    expect(onSelectDate).toHaveBeenCalledTimes(3);
    expect(onSelectDate).toHaveBeenLastCalledWith(new Date(2026, 0, 15));
    expect(onValidationResult).toHaveBeenLastCalledWith({ error: undefined });
  });

  it('shows the new date when value changes', () => {
    const formatDate = (date?: Date) => (date ? String(date.getFullYear()) : '');
    const firstDate = new Date(2026, 0, 15);
    const result = render(<DatePicker allowTextInput formatDate={formatDate} value={firstDate} />);
    const input = result.getByRole('combobox') as HTMLInputElement;
    expect(input.value).toBe('2026');

    result.rerender(<DatePicker allowTextInput formatDate={formatDate} value={new Date(2027, 0, 15)} />);
    expect(input.value).toBe('2027');

    result.rerender(<DatePicker allowTextInput formatDate={formatDate} value={firstDate} />);
    expect(input.value).toBe('2026');

    result.rerender(<DatePicker allowTextInput formatDate={formatDate} value={null} />);
    expect(input.value).toBe('');
  });
});
