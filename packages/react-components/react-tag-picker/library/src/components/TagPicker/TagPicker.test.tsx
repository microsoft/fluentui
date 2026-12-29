import * as React from 'react';
import { fireEvent, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { isConformant } from '../../testing/isConformant';
import { TagPicker } from './TagPicker';
import { TagPickerControl } from '../TagPickerControl/TagPickerControl';
import { TagPickerInput } from '../TagPickerInput/TagPickerInput';
import type { TagPickerInputProps } from '../TagPickerInput/TagPickerInput.types';
import { TagPickerList } from '../TagPickerList/TagPickerList';
import { TagPickerOption } from '../TagPickerOption/TagPickerOption';

describe('TagPicker', () => {
  it.each([
    ['single', 'Enter', true],
    ['single', ' ', true],
    ['single', 'Enter', false],
    ['single', ' ', false],
    ['multiselect', 'Enter', true],
    ['multiselect', ' ', true],
  ] as const)('closes once for %s %s with hasOption=%s', (selectionMode, key, hasOption) => {
    const onOpenChange = jest.fn();
    const onOptionSelect = jest.fn();
    const { getByRole } = render(
      <TagPicker open selectionMode={selectionMode} onOpenChange={onOpenChange} onOptionSelect={onOptionSelect}>
        <TagPickerControl>
          <TagPickerInput />
        </TagPickerControl>
        <TagPickerList>{hasOption && <TagPickerOption value="apple">Apple</TagPickerOption>}</TagPickerList>
      </TagPicker>,
    );
    const input = getByRole('combobox');
    fireEvent.change(input, { target: { value: 'a' } });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key, code: key === ' ' ? 'Space' : 'Enter' });

    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange.mock.calls[0][1].open).toBe(false);
    expect(onOptionSelect).toHaveBeenCalledTimes(hasOption ? 1 : 0);
    expect((input as HTMLInputElement).value).toBe('');
  });

  describe.each(['single', 'multiselect'] as const)('Space in the input with selectionMode %s', selectionMode => {
    const renderPicker = (inputProps?: TagPickerInputProps) => {
      const onOpenChange = jest.fn();
      const onOptionSelect = jest.fn();
      const { getByRole } = render(
        <TagPicker selectionMode={selectionMode} onOpenChange={onOpenChange} onOptionSelect={onOptionSelect}>
          <TagPickerControl>
            <TagPickerInput {...inputProps} />
          </TagPickerControl>
          <TagPickerList>
            <TagPickerOption value="apple">Apple</TagPickerOption>
            <TagPickerOption value="avocado">Avocado</TagPickerOption>
          </TagPickerList>
        </TagPicker>,
      );
      return { input: getByRole('combobox') as HTMLInputElement, onOpenChange, onOptionSelect };
    };

    it.each(['{Backspace}', '{ArrowLeft}{ArrowRight}', '{Shift}'])('types a space after %s', keys => {
      const { input, onOpenChange, onOptionSelect } = renderPicker();

      userEvent.type(input, `ap${keys} `);

      expect(input.value).toBe(keys === '{Backspace}' ? 'a ' : 'ap ');
      expect(input.getAttribute('aria-expanded')).toBe('true');
      expect(onOpenChange).not.toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ open: false }));
      expect(onOptionSelect).not.toHaveBeenCalled();
    });

    it('selects the active option after an arrow key', () => {
      const { input, onOptionSelect } = renderPicker();

      userEvent.type(input, 'a{ArrowDown} ');

      expect(onOptionSelect).toHaveBeenCalledTimes(1);
      expect(onOptionSelect.mock.calls[0][1].value).toBe('avocado');
      expect(input.getAttribute('aria-expanded')).toBe('false');
      expect(input.value).toBe('');
    });

    it('closes the list again when a second option is selected after a click', () => {
      const { input, onOptionSelect } = renderPicker();

      userEvent.type(input, '{ArrowDown} ');
      expect(input.getAttribute('aria-expanded')).toBe('false');

      userEvent.click(input);
      expect(input.getAttribute('aria-expanded')).toBe('true');
      userEvent.keyboard(' ');

      expect(onOptionSelect).toHaveBeenCalledTimes(2);
      expect(input.getAttribute('aria-expanded')).toBe('false');
    });

    it.each(['onKeyDown', 'onKeyDownCapture'])('stays open when %s blocks the typed spaces', handler => {
      const { input } = renderPicker({
        [handler]: (event: React.KeyboardEvent) => event.key === ' ' && event.preventDefault(),
      });

      userEvent.type(input, 'ap  ');

      expect(input.value).toBe('ap');
      expect(input.getAttribute('aria-expanded')).toBe('true');
    });
  });

  isConformant({
    Component: TagPicker,
    displayName: 'TagPicker',
    requiredProps: { children: <></> },
    disabledTests: [
      // TagPicker does not render DOM elements
      'component-handles-ref',
      'component-has-root-ref',
      'component-handles-classname',
      'component-has-static-classnames-object',
      // TagPicker does not have own styles
      'make-styles-overrides-win',
    ],
  });

  it('renders a default state', () => {
    const result = render(
      <TagPicker>
        <>Default Picker</>
        <>Default Picker</>
      </TagPicker>,
    );
    expect(result.container).toMatchSnapshot();
  });

  it('does not change expand label if label exists', () => {
    const { getByRole } = render(
      <TagPicker>
        <TagPickerControl
          expandIcon={{ 'aria-label': 'Expand Icon aria-label', 'aria-labelledby': 'Expand Icon aria-labelledby' }}
        >
          <TagPickerInput aria-labelledby="Selected Employees" />
        </TagPickerControl>
        <TagPickerList />
      </TagPicker>,
    );

    const expandButton = getByRole('button');
    expect(expandButton.getAttribute('aria-labelledby')).toContain('Expand Icon aria-label');
    expect(expandButton.getAttribute('aria-labelledby')).toContain('Expand Icon aria-labelledby');
  });

  it('sets expand label if not labelled', () => {
    const { getByRole } = render(
      <TagPicker>
        <TagPickerControl>
          <TagPickerInput aria-labelledby="Selected Employees" />
        </TagPickerControl>
        <TagPickerList />
      </TagPicker>,
    );

    const expandButton = getByRole('button');
    expect(expandButton.getAttribute('aria-labelledby')).toContain('Selected Employees');
  });

  it('sets expand button to disabled when TagPicker is disabled', () => {
    const { getByRole } = render(
      <TagPicker disabled>
        <TagPickerControl>
          <TagPickerInput />
        </TagPickerControl>
        <TagPickerList />
      </TagPicker>,
    );

    const expandButton = getByRole('button');
    expect(expandButton.getAttribute('aria-disabled')).toEqual('true');
  });
});
