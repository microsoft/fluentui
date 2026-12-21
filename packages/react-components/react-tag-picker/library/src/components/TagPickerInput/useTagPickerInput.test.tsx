import { renderHook, act } from '@testing-library/react-hooks';
import { ArrowLeft, Backspace, Enter, Space } from '@fluentui/keyboard-keys';
import { Field } from '@fluentui/react-field';
import * as React from 'react';
import { fireEvent, render } from '@testing-library/react';
import type { ForwardRefComponent } from '@fluentui/react-utilities';

import { TagPickerContextProvider } from '../../contexts/TagPickerContext';
import type { TagPickerContextValue } from '../../contexts/TagPickerContext';
import { useTagPickerInputBase_unstable, useTagPickerInput_unstable } from './useTagPickerInput';
import type { TagPickerInputBaseProps } from './TagPickerInput.types';
import { renderTagPickerInput_unstable } from './renderTagPickerInput';
import { TagPickerInput } from './TagPickerInput';
import { tagPickerInputCSSRules } from '../../utils/tokens';

const BaseInput: ForwardRefComponent<TagPickerInputBaseProps> = React.forwardRef((props, ref) =>
  renderTagPickerInput_unstable(useTagPickerInputBase_unstable(props, ref)),
);

const findLastFocusable = jest.fn();
jest.mock('@fluentui/react-tabster', () => ({
  ...jest.requireActual('@fluentui/react-tabster'),
  useFocusFinders: () => ({ findLastFocusable }),
}));

const makeContext = (overrides: Partial<TagPickerContextValue> = {}): TagPickerContextValue => ({
  triggerRef: React.createRef<HTMLInputElement>(),
  popoverRef: React.createRef<HTMLDivElement>(),
  targetRef: React.createRef<HTMLDivElement>(),
  tagPickerGroupRef: React.createRef<HTMLDivElement>(),
  secondaryActionRef: React.createRef<HTMLSpanElement>(),
  open: false,
  clearSelection: () => null,
  getOptionById: () => undefined,
  selectedOptions: [],
  selectOption: () => null,
  setHasFocus: () => null,
  setOpen: () => null,
  setValue: () => null,
  value: undefined,
  popoverId: 'input-popover-id',
  size: 'medium',
  selectionMode: 'multiselect',
  appearance: 'outline',
  disabled: false,
  ...overrides,
});

const wrap = (overrides: Partial<TagPickerContextValue> = {}): React.FC<{ children?: React.ReactNode }> => {
  const value = makeContext(overrides);
  const Wrapper: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
    <TagPickerContextProvider value={value}>{children}</TagPickerContextProvider>
  );
  return Wrapper;
};

describe('input stretch measurements', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each([
    [100, ''],
    [101, ''],
    [102, '100%'],
  ])('sets the styled width on mount for scrollWidth %s and offsetWidth 100', (scrollWidth, expectedWidth) => {
    jest.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(scrollWidth);
    jest.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(100);
    const { getByRole } = render(<TagPickerInput />, { wrapper: wrap() });

    expect(getByRole('combobox').style.getPropertyValue(tagPickerInputCSSRules.width)).toBe(expectedWidth);
  });

  it('updates the styled width on native input events and removes the listener on unmount', () => {
    const scrollWidth = jest.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(100);
    const offsetWidth = jest.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(100);
    const { getByRole, unmount } = render(<TagPickerInput />, { wrapper: wrap() });
    const input = getByRole('combobox');

    scrollWidth.mockReturnValue(120);
    fireEvent.input(input);
    expect(input.style.getPropertyValue(tagPickerInputCSSRules.width)).toBe('100%');

    scrollWidth.mockReturnValue(101);
    fireEvent.input(input);
    expect(input.style.getPropertyValue(tagPickerInputCSSRules.width)).toBe('');

    unmount();
    scrollWidth.mockClear();
    offsetWidth.mockClear();
    fireEvent.input(input);
    expect(scrollWidth).not.toHaveBeenCalled();
    expect(offsetWidth).not.toHaveBeenCalled();
  });

  it('remeasures the styled width when selectedOptions changes with a stable triggerRef', () => {
    const scrollWidth = jest.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(100);
    jest.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(100);
    const context = makeContext();
    const { getByRole, rerender } = render(
      <TagPickerContextProvider value={context}>
        <TagPickerInput />
      </TagPickerContextProvider>,
    );
    const input = getByRole('combobox');
    expect(input.style.getPropertyValue(tagPickerInputCSSRules.width)).toBe('');

    scrollWidth.mockReturnValue(120);
    rerender(
      <TagPickerContextProvider value={{ ...context, selectedOptions: ['tag'] }}>
        <TagPickerInput />
      </TagPickerContextProvider>,
    );
    expect(input.style.getPropertyValue(tagPickerInputCSSRules.width)).toBe('100%');

    scrollWidth.mockReturnValue(100);
    rerender(
      <TagPickerContextProvider value={{ ...context, selectedOptions: [] }}>
        <TagPickerInput />
      </TagPickerContextProvider>,
    );
    expect(input.style.getPropertyValue(tagPickerInputCSSRules.width)).toBe('');
  });

  it('does not measure or write stretch styles for the base input on mount, input or selection changes', () => {
    const scrollWidth = jest.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(120);
    const offsetWidth = jest.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(100);
    const setProperty = jest.spyOn(CSSStyleDeclaration.prototype, 'setProperty');
    const removeProperty = jest.spyOn(CSSStyleDeclaration.prototype, 'removeProperty');
    const context = makeContext();
    const inputRef = React.createRef<HTMLInputElement>();
    const { getByRole, rerender, unmount } = render(
      <TagPickerContextProvider value={context}>
        <BaseInput ref={inputRef} />
      </TagPickerContextProvider>,
    );
    const input = getByRole('combobox');
    expect(inputRef.current).toBe(input);
    expect(context.triggerRef.current).toBe(input);
    fireEvent.input(input);
    rerender(
      <TagPickerContextProvider value={{ ...context, selectedOptions: ['tag'] }}>
        <BaseInput ref={inputRef} />
      </TagPickerContextProvider>,
    );
    expect(input.style.getPropertyValue(tagPickerInputCSSRules.width)).toBe('');
    unmount();

    expect(scrollWidth).not.toHaveBeenCalled();
    expect(offsetWidth).not.toHaveBeenCalled();
    expect(setProperty).not.toHaveBeenCalledWith(tagPickerInputCSSRules.width, expect.anything());
    expect(removeProperty).not.toHaveBeenCalledWith(tagPickerInputCSSRules.width);
  });
});

describe('useTagPickerInput_unstable', () => {
  it('renders the input with type="text"', () => {
    const ref = React.createRef<HTMLInputElement>();
    const { result } = renderHook(() => useTagPickerInput_unstable({}, ref), { wrapper: wrap() });
    expect(result.current.root.type).toBe('text');
  });

  it('inherits size and disabled from picker context when not overridden by props', () => {
    const ref = React.createRef<HTMLInputElement>();
    const { result } = renderHook(() => useTagPickerInput_unstable({}, ref), {
      wrapper: wrap({ size: 'large', disabled: true }),
    });

    expect(result.current.size).toBe('large');
    expect(result.current.disabled).toBe(true);
  });

  // TagPicker sizes are `medium | large | extra-large`, which is not the Field size scale.
  it('ignores the size of a surrounding Field', () => {
    const ref = React.createRef<HTMLInputElement>();
    const PickerContext = wrap({ size: 'large' });
    const wrapper: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
      <Field label="Tags" size="small">
        <PickerContext>{children}</PickerContext>
      </Field>
    );

    const { result } = renderHook(() => useTagPickerInput_unstable({}, ref), { wrapper });

    // sanity check that the Field context is actually applied
    expect(result.current.root.id).toBeTruthy();

    expect(result.current.size).toBe('large');
    expect(result.current.root.size).toBeUndefined();
  });

  it('binds aria-controls to popoverId only when open and a popover exists', () => {
    const ref = React.createRef<HTMLInputElement>();
    const closed = renderHook(() => useTagPickerInput_unstable({}, ref), {
      wrapper: wrap({ open: false, popoverId: 'pop-1' }),
    });
    const opened = renderHook(() => useTagPickerInput_unstable({}, ref), {
      wrapper: wrap({ open: true, popoverId: 'pop-1' }),
    });
    const openedNoPopover = renderHook(() => useTagPickerInput_unstable({}, ref), {
      wrapper: wrap({ open: true, popoverId: 'pop-1', noPopover: true }),
    });

    expect(closed.result.current.root['aria-controls']).toBeUndefined();
    expect(opened.result.current.root['aria-controls']).toBe('pop-1');
    expect(openedNoPopover.result.current.root['aria-controls']).toBeUndefined();
  });

  it('closes the popover when Space is pressed while open', () => {
    const setOpen = jest.fn();
    const ref = React.createRef<HTMLInputElement>();
    const { result } = renderHook(() => useTagPickerInput_unstable({}, ref), {
      wrapper: wrap({ open: true, setOpen }),
    });

    const event = {
      key: Space,
      code: Space,
      currentTarget: { selectionStart: 0, selectionEnd: 0 },
      preventDefault: jest.fn(),
    } as unknown as React.KeyboardEvent<HTMLInputElement>;
    act(() => {
      result.current.root.onKeyDown?.(event);
    });

    expect(setOpen).toHaveBeenCalledWith(event, false);
  });

  it('keeps the popover open on the Space typed after an IME composition', () => {
    const setOpen = jest.fn();
    const ref = React.createRef<HTMLInputElement>();
    const { result } = renderHook(() => useTagPickerInput_unstable({}, ref), {
      wrapper: wrap({ open: true, setOpen }),
    });

    const keydown = (init: object) =>
      ({
        currentTarget: { selectionStart: 2, selectionEnd: 2 },
        preventDefault: jest.fn(),
        ...init,
      } as unknown as React.KeyboardEvent<HTMLInputElement>);
    act(() => {
      result.current.root.onKeyDown?.(keydown({ key: 'Process', code: 'KeyA', keyCode: 229 }));
      result.current.root.onKeyDown?.(keydown({ key: Space, code: Space }));
    });

    expect(setOpen).not.toHaveBeenCalled();
  });

  it('opens the popover when Enter is pressed while closed', () => {
    const setOpen = jest.fn();
    const ref = React.createRef<HTMLInputElement>();
    const { result } = renderHook(() => useTagPickerInput_unstable({}, ref), {
      wrapper: wrap({ open: false, setOpen }),
    });

    const event = {
      key: Enter,
      code: Enter,
      currentTarget: { selectionStart: 0, selectionEnd: 0 },
      preventDefault: jest.fn(),
    } as unknown as React.KeyboardEvent<HTMLInputElement>;
    act(() => {
      result.current.root.onKeyDown?.(event);
    });

    expect(setOpen).toHaveBeenCalledWith(event, true);
  });

  it.each([
    ['isComposing', { nativeEvent: { isComposing: true } }],
    ['keyCode 229', { keyCode: 229 }],
  ])('ignores Enter that commits IME composition (%s)', (_label, composition) => {
    const setOpen = jest.fn();
    const setValue = jest.fn();
    const ref = React.createRef<HTMLInputElement>();
    const opened = renderHook(() => useTagPickerInput_unstable({}, ref), {
      wrapper: wrap({ open: true, setOpen, setValue }),
    });
    const closed = renderHook(() => useTagPickerInput_unstable({}, ref), {
      wrapper: wrap({ open: false, setOpen, setValue }),
    });

    const event = {
      key: Enter,
      code: Enter,
      currentTarget: { selectionStart: 2, selectionEnd: 2 },
      preventDefault: jest.fn(),
      ...composition,
    } as unknown as React.KeyboardEvent<HTMLInputElement>;
    act(() => {
      opened.result.current.root.onKeyDown?.(event);
      closed.result.current.root.onKeyDown?.(event);
    });

    expect(setValue).not.toHaveBeenCalled();
    expect(setOpen).not.toHaveBeenCalled();
  });

  it.each([
    ['ArrowLeft', ArrowLeft],
    ['Backspace', Backspace],
  ])('looks for the last focusable inside the group when %s is pressed at the start of the input', (_label, key) => {
    findLastFocusable.mockReset();
    const group = document.createElement('div');
    const ref = React.createRef<HTMLInputElement>();
    const { result } = renderHook(() => useTagPickerInput_unstable({}, ref), {
      wrapper: wrap({ tagPickerGroupRef: { current: group } }),
    });

    const event = {
      key,
      code: key,
      currentTarget: { selectionStart: 0, selectionEnd: 0 },
      preventDefault: jest.fn(),
    } as unknown as React.KeyboardEvent<HTMLInputElement>;
    act(() => {
      result.current.root.onKeyDown?.(event);
    });

    expect(findLastFocusable).toHaveBeenCalledWith(group);
  });

  it.each([
    ['ArrowLeft', ArrowLeft],
    ['Backspace', Backspace],
  ])('keeps focus in the input when %s is pressed at the start of it while an IME is composing', (_label, key) => {
    findLastFocusable.mockReset();
    const ref = React.createRef<HTMLInputElement>();
    const { result } = renderHook(() => useTagPickerInput_unstable({}, ref), {
      wrapper: wrap({ tagPickerGroupRef: { current: document.createElement('div') } }),
    });

    const event = {
      key,
      code: key,
      nativeEvent: { isComposing: true },
      currentTarget: { selectionStart: 0, selectionEnd: 0 },
      preventDefault: jest.fn(),
    } as unknown as React.KeyboardEvent<HTMLInputElement>;
    act(() => {
      result.current.root.onKeyDown?.(event);
    });

    expect(findLastFocusable).not.toHaveBeenCalled();
  });

  it('forwards keydown events to the user-supplied onKeyDown', () => {
    const userKeyDown = jest.fn();
    const ref = React.createRef<HTMLInputElement>();
    const { result } = renderHook(() => useTagPickerInput_unstable({ onKeyDown: userKeyDown }, ref), {
      wrapper: wrap({ open: false }),
    });

    const event = {
      key: 'a',
      code: 'KeyA',
      currentTarget: { selectionStart: 1, selectionEnd: 1 },
      preventDefault: jest.fn(),
    } as unknown as React.KeyboardEvent<HTMLInputElement>;
    act(() => {
      result.current.root.onKeyDown?.(event);
    });

    expect(userKeyDown).toHaveBeenCalledWith(event);
  });
});

describe('useTagPickerInputBase_unstable root props', () => {
  it('does not forward component props to the root slot', () => {
    const ref = React.createRef<HTMLInputElement>();
    const { result } = renderHook(() => useTagPickerInputBase_unstable({ clearable: true }, ref), {
      wrapper: wrap(),
    });

    expect(result.current.root).not.toHaveProperty('clearable');
  });

  it('does not forward design-only props from the styled hook to the root slot', () => {
    const ref = React.createRef<HTMLInputElement>();
    const { result } = renderHook(() => useTagPickerInput_unstable({ appearance: 'underline', clearable: true }, ref), {
      wrapper: wrap(),
    });

    expect(result.current.root).not.toHaveProperty('appearance');
    expect(result.current.root).not.toHaveProperty('clearable');
  });
});
