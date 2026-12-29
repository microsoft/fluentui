import * as React from 'react';
import type { RenderResult } from '@testing-library/react';
import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { renderHook } from '@testing-library/react-hooks';
import { DEFAULT_DATE_FORMATTING, DayOfWeek, FirstWeekOfYear } from '@fluentui/react-calendar-compat';
import { DatePicker } from './DatePicker';
import { defaultDatePickerStrings } from './defaults';
import { useDatePicker_unstable } from './useDatePicker';
import { isConformant } from '../../testing/isConformant';
import { datePickerClassNames } from './useDatePickerStyles.styles';
import { resetIdsForTests } from '@fluentui/react-utilities';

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
    expect(result.findByTestId('test-id')).toBeTruthy();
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

  it.each(['click', 'ArrowDown', 'Enter'])('should open the calendar at the typed date (%s)', how => {
    const onSelectDate = jest.fn();
    const result = render(<DatePicker allowTextInput onSelectDate={onSelectDate} />);
    const input = result.getByRole('combobox');
    // With React 17, the effects of the first render can run as late as the next one, and one of them writes the text
    result.rerender(<DatePicker allowTextInput onSelectDate={onSelectDate} />);

    act(() => input.focus());
    fireEvent.change(input, { target: { value: '1/2/2026' } });
    if (how === 'click') {
      fireEvent.click(input);
    } else {
      fireEvent.keyDown(input, { key: how });
    }

    expect(queryByRoleDialog(result)!.textContent).toContain('January 2026');
    expect(document.activeElement!.textContent).toBe('2');
    expect(onSelectDate).toHaveBeenCalledTimes(1);
    expect(onSelectDate).toHaveBeenCalledWith(new Date(2026, 0, 2));
  });

  it('should select the typed date once when the app moves the focus in onSelectDate', () => {
    const onSelectDate = jest.fn(() => document.getElementById('next')!.focus());
    const getExample = () => (
      <>
        <DatePicker allowTextInput onSelectDate={onSelectDate} />
        <button id="next">Next</button>
      </>
    );
    const result = render(getExample());
    const input = result.getByRole('combobox');
    // With React 17, the effects of the first render can run as late as the next one, and one of them writes the text
    result.rerender(getExample());

    act(() => input.focus());
    fireEvent.change(input, { target: { value: '1/2/2026' } });
    fireEvent.keyDown(input, { key: 'ArrowDown' });

    expect(onSelectDate).toHaveBeenCalledTimes(1);
  });

  it.each(['ArrowDown', 'Enter'])('should validate an empty required input when the calendar closes (%s)', key => {
    const onValidationResult = jest.fn();
    const result = render(<DatePicker allowTextInput required onValidationResult={onValidationResult} />);
    const input = result.getByRole('combobox');

    act(() => input.focus());
    fireEvent.keyDown(input, { key });
    expect(queryByRoleDialog(result)!.contains(document.activeElement)).toBe(true);
    expect(onValidationResult).not.toHaveBeenCalled();

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(onValidationResult).toHaveBeenCalledTimes(1);
    expect(onValidationResult).toHaveBeenCalledWith({ error: 'required-input' });
  });

  it('should select the typed date when the app closes the calendar', async () => {
    const onSelectDate = jest.fn();
    const getDatePicker = (open: boolean) => <DatePicker allowTextInput open={open} onSelectDate={onSelectDate} />;
    const result = render(getDatePicker(false));
    const input = result.getByRole('combobox');
    // With React 17, the effects of the first render can run as late as the next one, and one of them writes the text
    result.rerender(getDatePicker(false));

    act(() => input.focus());
    fireEvent.change(input, { target: { value: '1/2/2026' } });
    result.rerender(getDatePicker(true));
    expect(queryByRoleDialog(result)!.contains(document.activeElement)).toBe(true);
    expect(onSelectDate).not.toHaveBeenCalled();

    result.rerender(getDatePicker(false));
    await waitFor(() => expect(onSelectDate).toHaveBeenCalledTimes(1));
    expect(onSelectDate).toHaveBeenCalledWith(new Date(2026, 0, 2));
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
