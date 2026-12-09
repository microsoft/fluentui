import * as React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { isConformant } from '../../testing/isConformant';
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
