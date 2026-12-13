import * as React from 'react';
import { render } from '@testing-library/react';
import { Listbox } from './Listbox';
import { Option } from '../Option/Option';
import { OptionGroup } from '../OptionGroup/OptionGroup';

const attributeNames = (element: Element) => element.getAttributeNames().sort();

describe('Listbox DOM attributes', () => {
  it('does not render component props as DOM attributes', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { getByTestId } = render(
      <Listbox
        data-testid="listbox"
        defaultSelectedOptions={['a']}
        disableAutoFocus
        multiselect={false}
        onOptionSelect={jest.fn()}
      >
        <OptionGroup data-testid="group" label="Group">
          <Option checkIcon="c" data-testid="option" disabled text="A" value="a">
            A
          </Option>
        </OptionGroup>
      </Listbox>,
    );

    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();

    expect(attributeNames(getByTestId('listbox'))).toEqual(['class', 'data-testid', 'role', 'tabindex']);
    expect(attributeNames(getByTestId('group'))).toEqual(['aria-labelledby', 'class', 'data-testid', 'role']);
    expect(attributeNames(getByTestId('option'))).toEqual([
      'aria-disabled',
      'aria-selected',
      'class',
      'data-testid',
      'id',
      'role',
    ]);
  });
});
