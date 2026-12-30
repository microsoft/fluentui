import * as React from 'react';
import { render } from '@testing-library/react';
import { TagPicker } from './TagPicker';
import { TagPickerControl } from '../TagPickerControl/TagPickerControl';
import { TagPickerInput } from '../TagPickerInput/TagPickerInput';
import { TagPickerList } from '../TagPickerList/TagPickerList';
import { TagPickerOption } from '../TagPickerOption/TagPickerOption';

const attributeNames = (element: Element) => element.getAttributeNames().sort();

describe('TagPicker DOM attributes', () => {
  it('does not render component props as DOM attributes', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { getByTestId } = render(
      <TagPicker open>
        <TagPickerControl
          data-testid="control"
          expandIcon={{ 'data-testid': 'expand-icon' } as React.HTMLAttributes<HTMLSpanElement>}
          secondaryAction={<button type="button">clear</button>}
        >
          <TagPickerInput
            appearance="underline"
            aria-label="Pick"
            clearable
            data-testid="input"
            disabled={false}
            name="tags"
            placeholder="Type"
            value="ap"
          />
        </TagPickerControl>
        <TagPickerList>
          <TagPickerOption value="apple">Apple</TagPickerOption>
        </TagPickerList>
      </TagPicker>,
    );

    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
    expect(attributeNames(getByTestId('control'))).toEqual(['aria-owns', 'class', 'data-testid']);
    expect(attributeNames(getByTestId('input'))).toEqual([
      'aria-activedescendant',
      'aria-controls',
      'aria-expanded',
      'aria-label',
      'class',
      'data-tabster',
      'data-testid',
      'name',
      'placeholder',
      'role',
      'type',
      'value',
    ]);
  });

  it('does not forward dangerouslySetInnerHTML to the control root', () => {
    const { getByTestId, queryByTestId } = render(
      <TagPicker>
        <TagPickerControl
          data-testid="control"
          {...({
            dangerouslySetInnerHTML: { __html: '<b data-testid="injected">injected</b>' },
          } as Pick<React.HTMLAttributes<HTMLDivElement>, 'dangerouslySetInnerHTML'>)}
        >
          <TagPickerInput aria-label="Pick" data-testid="input" />
        </TagPickerControl>
        <TagPickerList>
          <TagPickerOption value="apple">Apple</TagPickerOption>
        </TagPickerList>
      </TagPicker>,
    );

    expect(getByTestId('control').contains(getByTestId('input'))).toBe(true);
    expect(queryByTestId('injected')).toBeNull();
  });

  it('does not forward dangerouslySetInnerHTML to the input', () => {
    const { getByTestId } = render(
      <TagPicker>
        <TagPickerControl>
          <TagPickerInput
            aria-label="Pick"
            data-testid="input"
            {...({
              dangerouslySetInnerHTML: { __html: 'injected' },
            } as Pick<React.InputHTMLAttributes<HTMLInputElement>, 'dangerouslySetInnerHTML'>)}
          />
        </TagPickerControl>
        <TagPickerList>
          <TagPickerOption value="apple">Apple</TagPickerOption>
        </TagPickerList>
      </TagPicker>,
    );

    expect(getByTestId('input').innerHTML).toBe('');
  });
});
