import * as React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { Field } from '@fluentui/react-field';
import { isConformant } from '../../testing/isConformant';
import { pressTabWithTabsterMoveFocus } from '../../testing/pressTabWithTabsterMoveFocus';
import { Dropdown } from './Dropdown';
import { Option } from './Option';

describe('Dropdown', () => {
  isConformant({
    Component: Dropdown,
    displayName: 'Dropdown',
    primarySlot: 'button',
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
      <Dropdown open placeholder="Select an option">
        <Option>Option 1</Option>
        <Option>Option 2</Option>
        <Option>Option 3</Option>
      </Dropdown>,
    );
    expect(getByRole('combobox')).toBeInTheDocument();

    const listbox = getByRole('listbox');
    expect(listbox).toBeInTheDocument();
    expect(listbox).toHaveAttribute('popover', 'auto');
    expect(listbox).not.toHaveAttribute('hidden');

    expect(getAllByRole('option')).toHaveLength(3);
  });

  it('lets a consumer override the popover attribute', () => {
    const { getByRole } = render(
      <Dropdown open listbox={{ popover: 'manual' }} placeholder="Select an option">
        <Option>Option 1</Option>
        <Option>Option 2</Option>
      </Dropdown>,
    );

    expect(getByRole('listbox')).toHaveAttribute('popover', 'manual');
  });

  it('does not render a clear button when not clearable', () => {
    const { queryByRole } = render(
      <Dropdown defaultSelectedOptions={['Cat']}>
        <Option>Cat</Option>
      </Dropdown>,
    );
    expect(queryByRole('button', { name: 'Clear selection' })).toBeNull();
  });

  it('does not render a clear button when clearable but nothing is selected', () => {
    const { queryByRole } = render(
      <Dropdown clearable>
        <Option>Cat</Option>
      </Dropdown>,
    );
    expect(queryByRole('button', { name: 'Clear selection' })).toBeNull();
  });

  it('renders a clear button when clearable with a selection', () => {
    const { getByRole, queryByRole } = render(
      <Dropdown clearable defaultSelectedOptions={['Cat']} defaultValue="Cat">
        <Option>Cat</Option>
      </Dropdown>,
    );
    const button = getByRole('button', { name: 'Clear selection' });
    expect(button).toBeInTheDocument();
    expect(getByRole('combobox')).toHaveTextContent('Cat');

    fireEvent.click(button);

    expect(getByRole('combobox')).not.toHaveTextContent('Cat');
    expect(queryByRole('button', { name: 'Clear selection' })).toBeNull();
  });

  it('sets data-selected on the selected option', () => {
    const { getAllByRole } = render(
      <Dropdown open defaultSelectedOptions={['Dog']} placeholder="Select">
        <Option>Cat</Option>
        <Option>Dog</Option>
        <Option>Fish</Option>
      </Dropdown>,
    );
    const options = getAllByRole('option');
    expect(options[0]).not.toHaveAttribute('data-selected');
    expect(options[1]).toHaveAttribute('data-selected');
    expect(options[2]).not.toHaveAttribute('data-selected');
  });

  it('sets data-disabled on disabled options', () => {
    const { getAllByRole } = render(
      <Dropdown open placeholder="Select">
        <Option>Cat</Option>
        <Option disabled>Ferret</Option>
        <Option>Fish</Option>
      </Dropdown>,
    );
    const options = getAllByRole('option');
    expect(options[0]).not.toHaveAttribute('data-disabled');
    expect(options[1]).toHaveAttribute('data-disabled');
    expect(options[2]).not.toHaveAttribute('data-disabled');
  });

  it('selects the active option on Tab in single-select mode', () => {
    const onOptionSelect = jest.fn();
    const { getByRole } = render(
      <Dropdown defaultOpen onOptionSelect={onOptionSelect}>
        <Option>Cat</Option>
        <Option>Dog</Option>
      </Dropdown>,
    );

    fireEvent.keyDown(getByRole('combobox'), { key: 'Tab' });

    expect(onOptionSelect).toHaveBeenCalledTimes(1);
    expect(onOptionSelect.mock.calls[0][1]).toMatchObject({ optionValue: 'Cat', selectedOptions: ['Cat'] });
  });

  describe('tabster:movefocus', () => {
    it('selects the active option when the Tab keydown is stopped before React receives it', () => {
      const onOptionSelect = jest.fn();
      const { getByRole } = render(
        <Dropdown defaultOpen onOptionSelect={onOptionSelect}>
          <Option>Cat</Option>
          <Option>Dog</Option>
        </Dropdown>,
      );

      pressTabWithTabsterMoveFocus(getByRole('combobox'));

      expect(onOptionSelect).toHaveBeenCalledTimes(1);
      expect(onOptionSelect.mock.calls[0][1]).toMatchObject({ optionValue: 'Cat', selectedOptions: ['Cat'] });
    });

    it('selects once when both Tabster and React handle the same Tab keydown', () => {
      const onOptionSelect = jest.fn();
      const { getByRole } = render(
        <Dropdown defaultOpen onOptionSelect={onOptionSelect}>
          <Option>Cat</Option>
          <Option>Dog</Option>
        </Dropdown>,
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
          <Dropdown open>
            <Option>Cat</Option>
          </Dropdown>
        </Field>,
      );

      const labelId = getByText('Animal').id;
      expect(labelId).toBeTruthy();
      expect(getByRole('listbox')).toHaveAttribute('aria-labelledby', labelId);
    });

    it('does not override an explicit listbox label', () => {
      const { getByRole } = render(
        <Field label="Animal">
          <Dropdown open listbox={{ 'aria-label': 'Animals' }}>
            <Option>Cat</Option>
          </Dropdown>
        </Field>,
      );

      expect(getByRole('listbox')).not.toHaveAttribute('aria-labelledby');
    });

    it('labels a listbox with a custom id when the field label targets another element', () => {
      const { getByRole, getByText } = render(
        <Field label="Animal">
          <Dropdown open listbox={{ id: 'animal-listbox' }}>
            <Option>Cat</Option>
          </Dropdown>
        </Field>,
      );

      const label = getByText('Animal');
      expect(label.getAttribute('for')).toBeTruthy();
      expect(label.getAttribute('for')).not.toBe('animal-listbox');
      expect(getByRole('listbox')).toHaveAttribute('id', 'animal-listbox');
      expect(getByRole('listbox')).toHaveAttribute('aria-labelledby', label.id);
    });

    it('labels the listbox with aria-labelledby even when the field label targets the listbox', () => {
      const { getByRole, getByText } = render(
        <Field label={{ children: 'Animal', htmlFor: 'animal-listbox' }}>
          <Dropdown open listbox={{ id: 'animal-listbox' }}>
            <Option>Cat</Option>
          </Dropdown>
        </Field>,
      );

      const label = getByText('Animal');
      expect(label).toHaveAttribute('for', 'animal-listbox');
      expect(getByRole('listbox')).toHaveAttribute('aria-labelledby', label.id);
      expect(getByRole('listbox', { name: 'Animal' })).toHaveAttribute('id', 'animal-listbox');
    });
  });
});

describe('Dropdown DOM attributes', () => {
  it('does not render component props on the root or the button', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { container, getByRole } = render(
      <Dropdown
        aria-label="Options"
        className="custom"
        clearable
        defaultOpen={false}
        defaultSelectedOptions={['1']}
        disableAutoFocus
        name="choice"
        onActiveOptionChange={jest.fn()}
        onOpenChange={jest.fn()}
        onOptionSelect={jest.fn()}
        placeholder="Pick one"
        positioning="below"
        style={{ width: 100 }}
      >
        <Option value="1">Option 1</Option>
      </Dropdown>,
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
    // the placeholder is the button's content, not an attribute
    expect(getByRole('combobox').getAttributeNames().sort()).toEqual([
      'aria-expanded',
      'aria-label',
      'name',
      'role',
      'tabindex',
      'type',
    ]);
  });
});
