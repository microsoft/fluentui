import * as React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { Field } from '@fluentui/react-field';
import { isConformant } from '../../testing/isConformant';
import { pressTabWithTabsterMoveFocus } from '../../testing/pressTabWithTabsterMoveFocus';
import { Combobox } from './Combobox';
import { Option } from '../Dropdown/Option';

describe('Combobox', () => {
  isConformant({
    Component: Combobox,
    displayName: 'Combobox',
    primarySlot: 'input',
    requiredProps: {
      'aria-label': 'Options',
      open: true,
      children: (
        <>
          <Option>Option 1</Option>
          <Option>Option 2</Option>
        </>
      ),
    },
  });

  it('renders a default state', () => {
    const { getAllByRole, getByRole } = render(
      <Combobox open placeholder="Select an option">
        <Option>Option 1</Option>
        <Option>Option 2</Option>
        <Option>Option 3</Option>
      </Combobox>,
    );
    expect(getByRole('combobox')).toBeInTheDocument();

    const listbox = getByRole('listbox');
    expect(listbox).toBeInTheDocument();
    expect(listbox).toHaveAttribute('popover', 'auto');
    expect(listbox).not.toHaveAttribute('hidden');

    expect(getAllByRole('option')).toHaveLength(3);
  });

  it('hides the clear icon and ignores clicks when not clearable', () => {
    const { getByRole, getByTestId } = render(
      <Combobox
        defaultSelectedOptions={['Cat']}
        defaultValue="Cat"
        clearIcon={{ 'data-testid': 'clear' } as React.HTMLAttributes<HTMLSpanElement>}
      >
        <Option>Cat</Option>
      </Combobox>,
    );
    expect(getByTestId('clear')).toHaveAttribute('hidden');

    fireEvent.click(getByTestId('clear'));

    expect(getByRole('combobox')).toHaveValue('Cat');
  });

  it('hides the clear icon when clearable but nothing is selected', () => {
    const { getByRole, getByTestId } = render(
      <Combobox clearable clearIcon={{ 'data-testid': 'clear' } as React.HTMLAttributes<HTMLSpanElement>}>
        <Option>Cat</Option>
      </Combobox>,
    );
    expect(getByTestId('clear')).toHaveAttribute('hidden');

    fireEvent.click(getByTestId('clear'));

    expect(getByRole('combobox')).toHaveValue('');
  });

  it('shows the clear icon and clears when clearable with a selection', () => {
    const { getByRole, getByTestId } = render(
      <Combobox
        clearable
        defaultSelectedOptions={['Cat']}
        defaultValue="Cat"
        clearIcon={{ 'data-testid': 'clear' } as React.HTMLAttributes<HTMLSpanElement>}
      >
        <Option>Cat</Option>
      </Combobox>,
    );
    expect(getByTestId('clear')).not.toHaveAttribute('hidden');
    expect(getByRole('combobox')).toHaveValue('Cat');

    fireEvent.click(getByTestId('clear'));

    expect(getByRole('combobox')).toHaveValue('');
    expect(getByTestId('clear')).toHaveAttribute('hidden');
  });

  it('keeps a consumer-hidden clear icon hidden when clearable with a selection', () => {
    const { getByTestId } = render(
      <Combobox
        clearable
        defaultSelectedOptions={['Cat']}
        defaultValue="Cat"
        clearIcon={{ 'data-testid': 'clear', hidden: true } as React.HTMLAttributes<HTMLSpanElement>}
      >
        <Option>Cat</Option>
      </Combobox>,
    );

    expect(getByTestId('clear')).toHaveAttribute('hidden');
  });

  it('sets data-selected on the selected option', () => {
    const { getAllByRole } = render(
      <Combobox open defaultSelectedOptions={['Dog']} placeholder="Select">
        <Option>Cat</Option>
        <Option>Dog</Option>
        <Option>Fish</Option>
      </Combobox>,
    );
    const options = getAllByRole('option');
    expect(options[0]).not.toHaveAttribute('data-selected');
    expect(options[1]).toHaveAttribute('data-selected');
    expect(options[2]).not.toHaveAttribute('data-selected');
  });

  it('sets data-disabled on disabled options', () => {
    const { getAllByRole } = render(
      <Combobox open placeholder="Select">
        <Option>Cat</Option>
        <Option disabled>Ferret</Option>
        <Option>Fish</Option>
      </Combobox>,
    );
    const options = getAllByRole('option');
    expect(options[0]).not.toHaveAttribute('data-disabled');
    expect(options[1]).toHaveAttribute('data-disabled');
    expect(options[2]).not.toHaveAttribute('data-disabled');
  });

  it('selects the active option on Tab in single-select mode', () => {
    const onOptionSelect = jest.fn();
    const { getByRole } = render(
      <Combobox defaultOpen onOptionSelect={onOptionSelect}>
        <Option>Cat</Option>
        <Option>Dog</Option>
      </Combobox>,
    );

    fireEvent.keyDown(getByRole('combobox'), { key: 'Tab' });

    expect(onOptionSelect).toHaveBeenCalledTimes(1);
    expect(onOptionSelect.mock.calls[0][1]).toMatchObject({ optionValue: 'Cat', selectedOptions: ['Cat'] });
  });

  describe('tabster:movefocus', () => {
    it('selects the active option when the Tab keydown is stopped before React receives it', () => {
      const onOptionSelect = jest.fn();
      const { getByRole } = render(
        <Combobox defaultOpen onOptionSelect={onOptionSelect}>
          <Option>Cat</Option>
          <Option>Dog</Option>
        </Combobox>,
      );

      pressTabWithTabsterMoveFocus(getByRole('combobox'));

      expect(onOptionSelect).toHaveBeenCalledTimes(1);
      expect(onOptionSelect.mock.calls[0][1]).toMatchObject({ optionValue: 'Cat', selectedOptions: ['Cat'] });
    });

    it('selects once when both Tabster and React handle the same Tab keydown', () => {
      const onOptionSelect = jest.fn();
      const { getByRole } = render(
        <Combobox defaultOpen onOptionSelect={onOptionSelect}>
          <Option>Cat</Option>
          <Option>Dog</Option>
        </Combobox>,
      );

      pressTabWithTabsterMoveFocus(getByRole('combobox'), { propagateKeyDown: true });

      expect(onOptionSelect).toHaveBeenCalledTimes(1);
      expect(onOptionSelect.mock.calls[0][1]).toMatchObject({ optionValue: 'Cat', selectedOptions: ['Cat'] });
    });
  });

  describe('inside Field', () => {
    it('labels the listbox with the field label', () => {
      const { getByRole, getByText } = render(
        <Field label="Animal">
          <Combobox open>
            <Option>Cat</Option>
          </Combobox>
        </Field>,
      );

      const labelId = getByText('Animal').id;
      expect(labelId).toBeTruthy();
      expect(getByRole('listbox')).toHaveAttribute('aria-labelledby', labelId);
    });

    it('does not override an explicit listbox label', () => {
      const { getByRole } = render(
        <Field label="Animal">
          <Combobox open listbox={{ 'aria-label': 'Animals' }}>
            <Option>Cat</Option>
          </Combobox>
        </Field>,
      );

      expect(getByRole('listbox')).not.toHaveAttribute('aria-labelledby');
    });

    it('labels the listbox with aria-labelledby even when the field label targets the listbox', () => {
      const { getByRole, getByText } = render(
        <Field label={{ children: 'Animal', htmlFor: 'animal-listbox' }}>
          <Combobox open listbox={{ id: 'animal-listbox' }}>
            <Option>Cat</Option>
          </Combobox>
        </Field>,
      );

      const label = getByText('Animal');
      expect(label).toHaveAttribute('for', 'animal-listbox');
      expect(getByRole('listbox')).toHaveAttribute('aria-labelledby', label.id);
      expect(getByRole('listbox', { name: 'Animal' })).toHaveAttribute('id', 'animal-listbox');
    });
  });
});

describe('Combobox DOM attributes', () => {
  it('does not render component props on the root or the input', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { container, getByRole } = render(
      <Combobox
        aria-label="Options"
        className="custom"
        clearable
        defaultOpen={false}
        defaultSelectedOptions={['1']}
        defaultValue="Option 1"
        disableAutoFocus
        freeform
        name="choice"
        onActiveOptionChange={jest.fn()}
        onOpenChange={jest.fn()}
        onOptionSelect={jest.fn()}
        placeholder="Pick one"
        positioning="below"
        style={{ width: 100 }}
      >
        <Option value="1">Option 1</Option>
      </Combobox>,
    );

    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();

    const root = container.firstElementChild as HTMLElement;
    expect(
      root
        .getAttributeNames()
        .filter(name => !name.startsWith('data-'))
        .sort(),
    ).toEqual(['class', 'style']);
    // an input takes the placeholder as an attribute
    expect(getByRole('combobox').getAttributeNames().sort()).toEqual([
      'aria-expanded',
      'aria-label',
      'name',
      'placeholder',
      'role',
      'type',
      'value',
    ]);
  });
});
