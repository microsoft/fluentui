import * as React from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import { TagPicker } from './TagPicker';
import type { TagPickerProps } from './TagPicker.types';
import { TagPickerControl } from './TagPickerControl';
import type { TagPickerControlProps } from './TagPickerControl';
import { TagPickerGroup } from './TagPickerGroup';
import { useTagPickerGroupContextValues } from './TagPickerGroup';
import { TagPickerInput } from './TagPickerInput';
import { TagPickerButton } from './TagPickerButton';
import { TagPickerList } from './TagPickerList';
import { TagPickerOption } from './TagPickerOption';
import { Tag } from '../Tag';
import { Provider } from '../Provider';
import { isConformant } from '../../testing/isConformant';

const renderTagPicker = (props: Partial<Pick<TagPickerProps, 'disabled' | 'positioning' | 'selectedOptions'>> = {}) => {
  const { selectedOptions = [], ...tagPickerProps } = props;
  return render(
    <TagPicker open selectedOptions={selectedOptions} {...tagPickerProps}>
      <TagPickerControl>
        <TagPickerGroup aria-label="Selected animals">
          {selectedOptions.map(option => (
            <Tag data-testid={`tag-${option}`} key={option} value={option}>
              {option}
            </Tag>
          ))}
        </TagPickerGroup>
        <TagPickerInput aria-label="Select animals" />
      </TagPickerControl>
      <TagPickerList>
        <TagPickerOption value="cat">Cat</TagPickerOption>
        <TagPickerOption disabled value="ferret">
          Ferret
        </TagPickerOption>
        <TagPickerOption value="dog">Dog</TagPickerOption>
      </TagPickerList>
    </TagPicker>,
  );
};

// jsdom doesn't implement `CSS.supports()`, these tests cover the CSS anchor positioning path
beforeAll(() => {
  Object.defineProperty(globalThis, 'CSS', { value: { supports: () => true }, configurable: true, writable: true });
});

afterAll(() => {
  Reflect.deleteProperty(globalThis, 'CSS');
});

// A trigger and a popover as separate children: a single Fragment child would be treated as the popover alone.
const conformanceProps: TagPickerProps = {
  open: true,
  children: [
    <TagPickerControl key="control">
      <TagPickerInput aria-label="Select animals" />
    </TagPickerControl>,
    <TagPickerList aria-label="Animals" key="list">
      <TagPickerOption value="cat">Cat</TagPickerOption>
    </TagPickerList>,
  ],
};

describe('TagPicker', () => {
  isConformant({
    Component: TagPicker,
    displayName: 'TagPicker',
    disabledTests: [
      // TagPicker renders only context providers, so it has no root element of its own
      'component-handles-ref',
      'component-has-root-ref',
      'component-handles-classname',
      'consistent-callback-args',
      'make-styles-overrides-win',
    ],
    requiredProps: conformanceProps,
  });

  it('renders the trigger, listbox and option of the conformance fixture', () => {
    const { getByRole } = render(<TagPicker {...conformanceProps} />);

    expect(getByRole('combobox', { name: 'Select animals' })).toBeInTheDocument();
    expect(getByRole('listbox', { name: 'Animals' })).toBeInTheDocument();
    expect(getByRole('option', { name: 'Cat' })).toBeInTheDocument();
  });

  it('exposes the multiselect listbox default', () => {
    const { getByRole } = renderTagPicker();

    expect(getByRole('listbox')).toHaveAttribute('aria-multiselectable', 'true');
  });

  it('does not expose multiselection in single selection mode', () => {
    const { getByRole } = render(
      <TagPicker open selectionMode="single" selectedOptions={[]}>
        <TagPickerInput aria-label="Select animals" />
        <TagPickerList aria-label="Animals">
          <TagPickerOption value="cat">Cat</TagPickerOption>
        </TagPickerList>
      </TagPicker>,
    );

    expect(getByRole('listbox')).not.toHaveAttribute('aria-multiselectable');
  });

  it('exposes multiselection and updates option selection semantics', () => {
    const picker = (selectedOptions: string[]) => (
      <TagPicker open selectedOptions={selectedOptions}>
        <TagPickerInput aria-label="Select animals" />
        <TagPickerList>
          <TagPickerOption value="cat">Cat</TagPickerOption>
          <TagPickerOption value="dog">Dog</TagPickerOption>
        </TagPickerList>
      </TagPicker>
    );
    const { getByRole, getAllByRole, rerender } = render(picker(['cat']));

    expect(getByRole('option', { name: 'Cat' })).toHaveAttribute('aria-selected', 'true');
    expect(getByRole('option', { name: 'Dog' })).toHaveAttribute('aria-selected', 'false');
    expect(getByRole('option', { name: 'Cat' })).toHaveAttribute('data-selected', '');
    expect(getByRole('option', { name: 'Dog' })).not.toHaveAttribute('data-selected');
    getAllByRole('option').forEach(option => expect(option).not.toHaveAttribute('aria-checked'));
    getAllByRole('option').forEach(option => expect(option).not.toHaveAttribute('data-checked'));

    rerender(picker(['dog']));

    expect(getByRole('option', { name: 'Cat' })).toHaveAttribute('aria-selected', 'false');
    expect(getByRole('option', { name: 'Dog' })).toHaveAttribute('aria-selected', 'true');
    expect(getByRole('option', { name: 'Cat' })).not.toHaveAttribute('data-selected');
    expect(getByRole('option', { name: 'Dog' })).toHaveAttribute('data-selected', '');
  });

  it('preserves checked-only selection for selected and unselected options', () => {
    const picker = (selectedOptions: string[]) => (
      <TagPicker open selectedOptions={selectedOptions}>
        <TagPickerInput aria-label="Select animals" />
        <TagPickerList>
          <TagPickerOption value="cat" aria-checked={selectedOptions.includes('cat')}>
            Cat
          </TagPickerOption>
          <TagPickerOption value="dog" aria-checked={selectedOptions.includes('dog')}>
            Dog
          </TagPickerOption>
        </TagPickerList>
      </TagPicker>
    );
    const { getByRole, getAllByRole, rerender } = render(picker(['cat']));

    expect(getByRole('option', { name: 'Cat' })).toHaveAttribute('aria-checked', 'true');
    expect(getByRole('option', { name: 'Dog' })).toHaveAttribute('aria-checked', 'false');
    expect(getByRole('option', { name: 'Cat' })).toHaveAttribute('data-checked', '');
    expect(getByRole('option', { name: 'Cat' })).toHaveAttribute('data-selected', '');
    expect(getByRole('option', { name: 'Dog' })).not.toHaveAttribute('data-checked');
    expect(getByRole('option', { name: 'Dog' })).not.toHaveAttribute('data-selected');
    getAllByRole('option').forEach(option => expect(option).not.toHaveAttribute('aria-selected'));

    rerender(picker(['dog']));

    expect(getByRole('option', { name: 'Cat' })).toHaveAttribute('aria-checked', 'false');
    expect(getByRole('option', { name: 'Dog' })).toHaveAttribute('aria-checked', 'true');
    expect(getByRole('option', { name: 'Cat' })).not.toHaveAttribute('data-checked');
    expect(getByRole('option', { name: 'Cat' })).not.toHaveAttribute('data-selected');
    expect(getByRole('option', { name: 'Dog' })).toHaveAttribute('data-checked', '');
    expect(getByRole('option', { name: 'Dog' })).toHaveAttribute('data-selected', '');
    getAllByRole('option').forEach(option => expect(option).not.toHaveAttribute('aria-selected'));
  });

  it('preserves explicitly supplied selected and checked states', () => {
    const { getByRole } = render(
      <TagPicker open selectedOptions={['cat']}>
        <TagPickerInput aria-label="Select animals" />
        <TagPickerList>
          <TagPickerOption value="cat" aria-selected={false} aria-checked>
            Cat
          </TagPickerOption>
          <TagPickerOption value="dog" aria-selected aria-checked={false}>
            Dog
          </TagPickerOption>
        </TagPickerList>
      </TagPicker>,
    );

    expect(getByRole('option', { name: 'Cat' })).toHaveAttribute('aria-selected', 'false');
    expect(getByRole('option', { name: 'Cat' })).toHaveAttribute('aria-checked', 'true');
    expect(getByRole('option', { name: 'Dog' })).toHaveAttribute('aria-selected', 'true');
    expect(getByRole('option', { name: 'Dog' })).toHaveAttribute('aria-checked', 'false');
    expect(getByRole('option', { name: 'Cat' })).toHaveAttribute('data-selected', '');
    expect(getByRole('option', { name: 'Cat' })).toHaveAttribute('data-checked', '');
    expect(getByRole('option', { name: 'Dog' })).not.toHaveAttribute('data-selected');
    expect(getByRole('option', { name: 'Dog' })).not.toHaveAttribute('data-checked');
  });

  it.each(['true', 'false', 'mixed'] as const)('exposes aria-checked="%s" for styling', checked => {
    const { getByRole } = render(
      <TagPicker open>
        <TagPickerInput aria-label="Select animals" />
        <TagPickerList>
          <TagPickerOption value="cat" aria-checked={checked}>
            Cat
          </TagPickerOption>
        </TagPickerList>
      </TagPicker>,
    );
    const option = getByRole('option', { name: 'Cat' });

    expect(option).toHaveAttribute('aria-checked', checked);
    expect(option).not.toHaveAttribute('aria-selected');
    expect(option).not.toHaveAttribute('data-selected');
    if (checked === 'false') {
      expect(option).not.toHaveAttribute('data-checked');
    } else {
      expect(option).toHaveAttribute('data-checked', checked === 'mixed' ? 'mixed' : '');
    }
  });

  it('preserves consumer ARIA props, refs and option click handlers', () => {
    const listRef = React.createRef<HTMLDivElement>();
    const optionRef = React.createRef<HTMLDivElement>();
    const onClick = jest.fn();
    const onOptionSelect = jest.fn();
    const { getByRole } = render(
      <TagPicker open selectedOptions={['cat']} onOptionSelect={onOptionSelect}>
        <TagPickerInput aria-label="Select animals" />
        <TagPickerList ref={listRef} aria-multiselectable={false} aria-label="Animals">
          <TagPickerOption ref={optionRef} value="cat" aria-selected={false} onClick={onClick}>
            Cat
          </TagPickerOption>
          <TagPickerOption value="dog" aria-selected>
            Dog
          </TagPickerOption>
        </TagPickerList>
      </TagPicker>,
    );

    expect(listRef.current).toBe(getByRole('listbox', { name: 'Animals' }));
    expect(listRef.current).toHaveAttribute('aria-multiselectable', 'false');
    expect(optionRef.current).toBe(getByRole('option', { name: 'Cat' }));
    expect(optionRef.current).toHaveAttribute('aria-selected', 'false');
    expect(getByRole('option', { name: 'Dog' })).toHaveAttribute('aria-selected', 'true');

    fireEvent.click(optionRef.current!);

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onOptionSelect).toHaveBeenCalledTimes(1);
  });

  it.each([
    [true, undefined, true],
    [true, false, true],
    [false, true, true],
    [false, false, false],
  ])('inherits button disabled state (picker=%s, button=%s)', (pickerDisabled, buttonDisabled, expected) => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = jest.fn();
    const { getByRole } = render(
      <TagPicker disabled={pickerDisabled}>
        <TagPickerButton ref={ref} disabled={buttonDisabled} onClick={onClick}>
          Select animals
        </TagPickerButton>
        <TagPickerList>
          <TagPickerOption value="cat">Cat</TagPickerOption>
        </TagPickerList>
      </TagPicker>,
    );
    const button = getByRole('combobox');

    expect(ref.current).toBe(button);
    if (expected) {
      expect(button).toBeDisabled();
      expect(button).toHaveAttribute('data-disabled');
    } else {
      expect(button).not.toBeDisabled();
      expect(button).not.toHaveAttribute('data-disabled');
    }
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(expected ? 0 : 1);
  });

  it('renders the input trigger and the options list when open', () => {
    const { getByRole, getAllByRole } = renderTagPicker();

    expect(getByRole('combobox')).toBeInTheDocument();
    expect(getByRole('listbox')).toBeInTheDocument();
    expect(getAllByRole('option')).toHaveLength(3);
  });

  it('sets data-disabled on disabled options', () => {
    const { getAllByRole } = renderTagPicker();
    const options = getAllByRole('option');

    expect(options[0]).not.toHaveAttribute('data-disabled');
    expect(options[1]).toHaveAttribute('data-disabled');
    expect(options[2]).not.toHaveAttribute('data-disabled');
  });

  it('ArrowDown navigation sets aria-activedescendant to a rendered option', () => {
    const { getByRole, getAllByRole } = renderTagPicker();
    const combobox = getByRole('combobox');

    act(() => combobox.focus());
    fireEvent.keyDown(combobox, { key: 'ArrowDown' });

    const activeId = combobox.getAttribute('aria-activedescendant');
    expect(activeId).toBeTruthy();

    const activeOption = getAllByRole('option').find(o => o.id === activeId);
    expect(activeOption).toBeDefined();
  });

  it('renders selected options as tags and applies the focusgroup attribute on the group', () => {
    const { getByRole } = renderTagPicker({ selectedOptions: ['Dog'] });

    const group = getByRole('toolbar', { name: 'Selected animals' });
    expect(group).toHaveAttribute('focusgroup', 'toolbar inline wrap');
    expect(group).not.toHaveAttribute('data-tabster');
    expect(group).toHaveTextContent('Dog');
  });

  it('does not render the group when nothing is selected', () => {
    const { queryByRole } = renderTagPicker({ selectedOptions: [] });

    expect(queryByRole('toolbar', { name: 'Selected animals' })).not.toBeInTheDocument();
  });

  it('sets data-disabled on the control when disabled', () => {
    const { getByRole } = renderTagPicker({ disabled: true });

    expect(getByRole('combobox')).toBeDisabled();
  });

  it.each(['ArrowLeft', 'Backspace'])('moves focus to the last tag on %s at the start of the input', key => {
    const { getByRole, getByTestId } = renderTagPicker({ selectedOptions: ['Cat', 'Dog'] });
    const input = getByRole('combobox') as HTMLInputElement;

    act(() => input.focus());
    input.setSelectionRange(0, 0);
    fireEvent.keyDown(input, { key });

    expect(getByTestId('tag-Dog')).toHaveFocus();
  });

  it('moves focus between the input and the last tag with mirrored arrow keys in right-to-left layouts', () => {
    const { getByRole, getByTestId } = render(
      <Provider dir="rtl">
        <TagPicker selectedOptions={['Cat', 'Dog']}>
          <TagPickerControl>
            <TagPickerGroup aria-label="Selected animals">
              <Tag data-testid="tag-Cat" value="Cat">
                Cat
              </Tag>
              <Tag data-testid="tag-Dog" value="Dog">
                Dog
              </Tag>
            </TagPickerGroup>
            <TagPickerInput aria-label="Select animals" />
          </TagPickerControl>
          <TagPickerList aria-label="Animals">
            <TagPickerOption value="Fox">Fox</TagPickerOption>
          </TagPickerList>
        </TagPicker>
      </Provider>,
    );
    const input = getByRole('combobox') as HTMLInputElement;
    act(() => input.focus());
    input.setSelectionRange(0, 0);

    fireEvent.keyDown(input, { key: 'ArrowLeft' });
    expect(input).toHaveFocus();

    fireEvent.keyDown(input, { key: 'ArrowRight' });
    expect(getByTestId('tag-Dog')).toHaveFocus();

    fireEvent.keyDown(getByTestId('tag-Dog'), { key: 'ArrowLeft' });
    expect(input).toHaveFocus();
  });

  it('keeps focus in the input when Backspace is pressed away from the start', () => {
    const { getByRole, getByTestId } = renderTagPicker({ selectedOptions: ['Dog'] });
    const input = getByRole('combobox') as HTMLInputElement;

    act(() => input.focus());
    fireEvent.change(input, { target: { value: 'Cat' } });
    input.setSelectionRange(2, 2);
    fireEvent.keyDown(input, { key: 'Backspace' });

    expect(input).toHaveFocus();
    expect(getByTestId('tag-Dog')).not.toHaveFocus();
  });

  it('uses only the consumer positioning configuration', () => {
    const { getByRole } = renderTagPicker({
      positioning: { position: 'above', align: 'end', fallbackPositions: ['below'] },
    });
    const listbox = getByRole('listbox');

    expect(listbox).toHaveAttribute('data-placement', 'above-end');
    expect(listbox).toHaveStyle({ positionArea: 'block-start span-inline-start' });
    expect(listbox).toHaveStyle({ positionTryFallbacks: 'block-end' });
    expect(listbox).not.toHaveStyle({ width: 'anchor-size(width)' });
  });

  it('does not apply a TagPicker-specific offset when positioning is omitted', () => {
    const { getByRole } = renderTagPicker();

    expect(getByRole('listbox')).toHaveStyle({ margin: '0px' });
  });
});

describe('TagPicker control gestures', () => {
  const ControlFixture = ({ disabled = false, ...props }: TagPickerControlProps & { disabled?: boolean }) => (
    <TagPicker disabled={disabled} selectedOptions={['Cat']}>
      <TagPickerControl data-testid="control" expandIcon={<span data-testid="expand">Expand</span>} {...props}>
        <TagPickerGroup aria-label="Selected animals">
          <Tag value="Cat">Cat</Tag>
        </TagPickerGroup>
        <TagPickerInput aria-label="Select animals" />
      </TagPickerControl>
      <TagPickerList>
        <TagPickerOption value="dog">Dog</TagPickerOption>
      </TagPickerList>
    </TagPicker>
  );
  const renderControl = (props: TagPickerControlProps = {}) => render(<ControlFixture {...props} />);

  it('clears stale intent before a consumer capture handler stops the next mousedown', () => {
    let cancel = false;
    const onMouseDownCapture = jest.fn((event: React.MouseEvent) => {
      if (cancel) {
        event.stopPropagation();
      }
    });
    const { getByTestId, getByRole } = renderControl({ onMouseDownCapture });
    const control = getByTestId('control');

    fireEvent.mouseDown(control);
    cancel = true;
    fireEvent.mouseDown(control);
    fireEvent.click(control);

    expect(onMouseDownCapture).toHaveBeenCalledTimes(2);
    expect(getByRole('combobox')).toHaveAttribute('aria-expanded', 'false');
  });

  it('does not focus or open when the parent picker is disabled', () => {
    const { getByTestId, getByRole } = render(<ControlFixture disabled />);
    const input = getByRole('combobox');
    const focus = jest.spyOn(input, 'focus');

    fireEvent.mouseDown(getByTestId('control'));
    fireEvent.click(getByTestId('control'));

    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(focus).not.toHaveBeenCalled();
  });

  it('discards pending opening when disabled between mousedown and click', () => {
    const { getByTestId, getByRole, rerender } = render(<ControlFixture />);
    fireEvent.mouseDown(getByTestId('control'));
    rerender(<ControlFixture disabled />);
    const focus = jest.spyOn(getByRole('combobox'), 'focus');
    fireEvent.click(getByTestId('control'));
    expect(getByRole('combobox')).toHaveAttribute('aria-expanded', 'false');
    expect(focus).not.toHaveBeenCalled();
    rerender(<ControlFixture />);
    fireEvent.click(getByTestId('control'));
    expect(getByRole('combobox')).toHaveAttribute('aria-expanded', 'false');
  });

  it.each(['control', 'expand', 'group', 'aside'])('opens on click, not mousedown, on the %s', target => {
    const { getByTestId, getByRole } = renderControl();
    const input = getByRole('combobox');
    const control =
      target === 'group'
        ? getByRole('toolbar', { name: 'Selected animals' })
        : target === 'aside'
        ? getByTestId('expand').parentElement!.parentElement!
        : getByTestId(target);

    fireEvent.mouseDown(control);
    expect(input).toHaveFocus();
    expect(input).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(control);
    expect(input).toHaveAttribute('aria-expanded', 'true');
  });

  it.each(['onMouseDown', 'onClick'] as const)('allows %s to cancel opening', handler => {
    const onEvent = jest.fn((event: React.MouseEvent) => event.preventDefault());
    const { getByTestId, getByRole } = renderControl({ [handler]: onEvent });
    const control = getByTestId('control');

    fireEvent.mouseDown(control);
    fireEvent.click(control);

    expect(onEvent).toHaveBeenCalledTimes(1);
    expect(getByRole('combobox')).toHaveAttribute('aria-expanded', 'false');
  });

  it.each(['mouseLeave', 'pointerCancel', 'blur'] as const)('discards the pending gesture on %s', event => {
    const { getByTestId, getByRole } = renderControl();
    const control = getByTestId('control');

    fireEvent.mouseDown(control);
    fireEvent[event](control);
    fireEvent.click(control);

    expect(getByRole('combobox')).toHaveAttribute('aria-expanded', 'false');
  });

  it('does not toggle when a gesture starts in the input and ends on the control', () => {
    const { getByTestId, getByRole } = renderControl();

    fireEvent.mouseDown(getByRole('combobox'));
    fireEvent.click(getByTestId('control'));

    expect(getByRole('combobox')).toHaveAttribute('aria-expanded', 'false');
  });

  it('leaves secondary actions independent of control toggling', () => {
    const onClick = jest.fn();
    const { getByTestId, getByRole } = renderControl({
      secondaryAction: <button onClick={onClick}>More</button>,
    });

    fireEvent.mouseDown(getByRole('button', { name: 'More' }));
    fireEvent.click(getByRole('button', { name: 'More' }));
    fireEvent.click(getByTestId('control'));

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(getByRole('combobox')).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('TagPickerGroup composition', () => {
  it('defaults to role="toolbar" (the TagGroup base default) so consumers can override if needed', () => {
    const { getByRole } = renderTagPicker({ selectedOptions: ['Cat'] });

    expect(getByRole('toolbar', { name: 'Selected animals' })).toBeInTheDocument();
  });

  it('allows consumers to override the default role via props', () => {
    const { getByRole, queryByRole } = render(
      <TagPicker open selectedOptions={['Cat']}>
        <TagPickerControl>
          <TagPickerGroup aria-label="Selected animals" role="group">
            <Tag value="Cat">Cat</Tag>
          </TagPickerGroup>
          <TagPickerInput aria-label="Select animals" />
        </TagPickerControl>
        <TagPickerList>
          <TagPickerOption value="cat">Cat</TagPickerOption>
        </TagPickerList>
      </TagPicker>,
    );

    expect(getByRole('group', { name: 'Selected animals' })).toBeInTheDocument();
    expect(queryByRole('toolbar', { name: 'Selected animals' })).not.toBeInTheDocument();
  });

  it('makes tags dismissible by default via group context', () => {
    const { getByTestId } = renderTagPicker({ selectedOptions: ['Cat', 'Dog'] });

    // data-testid values come from renderTagPicker's `tag-${option}` pattern.
    // data-dismissible is set on the Tag root by useTag when dismissible=true (the default).
    expect(getByTestId('tag-Cat')).toHaveAttribute('data-dismissible');
    expect(getByTestId('tag-Dog')).toHaveAttribute('data-dismissible');
  });

  it('allows consumers to suppress dismissal by passing dismissible={false}', () => {
    const { getByTestId } = render(
      <TagPicker open selectedOptions={['Cat', 'Dog']}>
        <TagPickerControl>
          <TagPickerGroup aria-label="Selected animals" dismissible={false}>
            <Tag data-testid="tag-Cat" value="Cat">
              Cat
            </Tag>
            <Tag data-testid="tag-Dog" value="Dog">
              Dog
            </Tag>
          </TagPickerGroup>
          <TagPickerInput aria-label="Select animals" />
        </TagPickerControl>
        <TagPickerList>
          <TagPickerOption value="cat">Cat</TagPickerOption>
          <TagPickerOption value="dog">Dog</TagPickerOption>
        </TagPickerList>
      </TagPicker>,
    );

    // When dismissible={false} the group context sets dismissible=false, so useTag omits data-dismissible.
    expect(getByTestId('tag-Cat')).not.toHaveAttribute('data-dismissible');
    expect(getByTestId('tag-Dog')).not.toHaveAttribute('data-dismissible');
  });

  it('keeps the option selected when a dismissal is prevented', () => {
    const onOptionSelect = jest.fn();
    const { getByTestId, rerender } = render(
      <TagPicker selectedOptions={['Cat', 'Dog']} onOptionSelect={onOptionSelect}>
        <TagPickerControl>
          <TagPickerGroup aria-label="Selected animals" onDismiss={event => event.preventDefault()}>
            <Tag data-testid="tag-Cat" value="Cat">
              Cat
            </Tag>
            <Tag value="Dog">Dog</Tag>
          </TagPickerGroup>
          <TagPickerInput aria-label="Select animals" />
        </TagPickerControl>
        <TagPickerList aria-label="Animals">
          <TagPickerOption value="Fox">Fox</TagPickerOption>
        </TagPickerList>
      </TagPicker>,
    );

    fireEvent.keyDown(getByTestId('tag-Cat'), { key: 'Delete' });
    expect(onOptionSelect).not.toHaveBeenCalled();

    rerender(
      <TagPicker selectedOptions={['Cat', 'Dog']} onOptionSelect={onOptionSelect}>
        <TagPickerControl>
          <TagPickerGroup aria-label="Selected animals">
            <Tag data-testid="tag-Cat" value="Cat">
              Cat
            </Tag>
            <Tag value="Dog">Dog</Tag>
          </TagPickerGroup>
          <TagPickerInput aria-label="Select animals" />
        </TagPickerControl>
        <TagPickerList aria-label="Animals">
          <TagPickerOption value="Fox">Fox</TagPickerOption>
        </TagPickerList>
      </TagPicker>,
    );
    fireEvent.keyDown(getByTestId('tag-Cat'), { key: 'Delete' });
    expect(onOptionSelect).toHaveBeenCalledTimes(1);
    expect(onOptionSelect.mock.calls[0][1]).toMatchObject({ value: 'Cat', selectedOptions: ['Dog'] });
  });

  it('keeps an uncontrolled option selected and focused when onDismiss prevents the dismissal', () => {
    const onOptionSelect = jest.fn();
    const renderPicker = (onDismiss?: (event: React.SyntheticEvent) => void) => (
      <TagPicker defaultSelectedOptions={['Cat']} onOptionSelect={onOptionSelect}>
        <TagPickerControl>
          <TagPickerGroup aria-label="Selected animals" onDismiss={onDismiss}>
            <Tag data-testid="tag-Cat" value="Cat">
              Cat
            </Tag>
          </TagPickerGroup>
          <TagPickerInput aria-label="Select animals" />
        </TagPickerControl>
        <TagPickerList aria-label="Animals">
          <TagPickerOption value="Cat">Cat</TagPickerOption>
        </TagPickerList>
      </TagPicker>
    );
    const { getByRole, getByTestId, rerender } = render(renderPicker(event => event.preventDefault()));
    const tag = getByTestId('tag-Cat');

    act(() => tag.focus());
    fireEvent.keyDown(tag, { key: 'Delete' });

    expect(onOptionSelect).not.toHaveBeenCalled();
    expect(tag).toHaveFocus();
    expect(getByRole('combobox')).not.toHaveFocus();

    // 'Cat' is still selected, so an allowed dismissal removes it rather than selecting it again.
    rerender(renderPicker());
    fireEvent.keyDown(getByTestId('tag-Cat'), { key: 'Delete' });
    expect(onOptionSelect).toHaveBeenCalledTimes(1);
    expect(onOptionSelect.mock.calls[0][1]).toMatchObject({ value: 'Cat', selectedOptions: [] });
  });

  it('does not move focus to the input when the last dismissal is prevented by onOptionSelect', () => {
    const { getByRole, getByTestId } = render(
      <TagPicker selectedOptions={['Cat']} onOptionSelect={event => event.preventDefault()}>
        <TagPickerControl>
          <TagPickerGroup aria-label="Selected animals">
            <Tag data-testid="tag-Cat" value="Cat">
              Cat
            </Tag>
          </TagPickerGroup>
          <TagPickerInput aria-label="Select animals" />
        </TagPickerControl>
        <TagPickerList aria-label="Animals">
          <TagPickerOption value="Fox">Fox</TagPickerOption>
        </TagPickerList>
      </TagPicker>,
    );
    const tag = getByTestId('tag-Cat');

    act(() => tag.focus());
    fireEvent.keyDown(tag, { key: 'Delete' });

    expect(tag).toHaveFocus();
    expect(getByRole('combobox')).not.toHaveFocus();
  });

  it('moves focus to the input on the next key from the last enabled tag before a trailing disabled tag', () => {
    const { getByRole, getByTestId } = render(
      <TagPicker selectedOptions={['Cat', 'Dog']}>
        <TagPickerControl>
          <TagPickerGroup aria-label="Selected animals">
            <Tag data-testid="tag-Cat" value="Cat">
              Cat
            </Tag>
            <Tag as="span" disabled tabIndex={-1} value="Dog">
              Dog
            </Tag>
          </TagPickerGroup>
          <TagPickerInput aria-label="Select animals" />
        </TagPickerControl>
        <TagPickerList aria-label="Animals">
          <TagPickerOption value="Fox">Fox</TagPickerOption>
        </TagPickerList>
      </TagPicker>,
    );
    const input = getByRole('combobox') as HTMLInputElement;
    const tag = getByTestId('tag-Cat');

    act(() => input.focus());
    input.setSelectionRange(0, 0);
    fireEvent.keyDown(input, { key: 'ArrowLeft' });
    expect(tag).toHaveFocus();

    fireEvent.keyDown(tag, { key: 'ArrowRight' });
    expect(input).toHaveFocus();
  });

  it('exports useTagPickerGroupContextValues as a composable hook', () => {
    expect(typeof useTagPickerGroupContextValues).toBe('function');
  });
});
