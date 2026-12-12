import * as React from 'react';
import { render } from '@testing-library/react';
import { isConformant } from '../../testing/isConformant';
import { Field } from '../Field';
import { Radio } from './Radio';
import { RadioGroup } from './RadioGroup';

describe('RadioGroup', () => {
  isConformant({
    Component: RadioGroup,
    displayName: 'RadioGroup',
  });

  it('renders a default state', () => {
    const { getByRole, getByText } = render(<RadioGroup>Default RadioGroup</RadioGroup>);
    const radiogroup = getByRole('radiogroup');

    expect(radiogroup).toBeInTheDocument();
    expect(getByText('Default RadioGroup')).toBeInTheDocument();
    expect(radiogroup).not.toHaveAttribute('data-disabled');
  });

  it('exposes resolved disabled state', () => {
    const { getByRole } = render(<RadioGroup disabled />);
    expect(getByRole('radiogroup')).toHaveAttribute('data-disabled');
  });

  it('does not render the invalid disabled and required attributes on the native radio label', () => {
    const { container, getByRole } = render(
      <RadioGroup disabled required>
        <Radio value="a" label="A" />
      </RadioGroup>,
    );
    const label = container.querySelector('label')!;

    expect(label).not.toHaveAttribute('disabled');
    expect(label).not.toHaveAttribute('required');
    expect(getByRole('radio').parentElement).toHaveAttribute('data-disabled');
    expect(getByRole('radio')).toBeRequired();
  });

  it('renders data-invalid on the root when aria-invalid is set', () => {
    const { getByRole, rerender } = render(<RadioGroup aria-invalid />);

    expect(getByRole('radiogroup')).toHaveAttribute('data-invalid', '');

    rerender(<RadioGroup aria-invalid="false" />);
    expect(getByRole('radiogroup')).not.toHaveAttribute('data-invalid');

    rerender(<RadioGroup aria-invalid="grammar" />);
    expect(getByRole('radiogroup')).not.toHaveAttribute('data-invalid');
    expect(getByRole('radiogroup')).toHaveAttribute('aria-invalid', 'grammar');
  });

  it('renders data-invalid on the root inside an error Field', () => {
    const { getByRole } = render(
      <Field label="Field" validationState="error">
        <RadioGroup />
      </Field>,
    );

    expect(getByRole('radiogroup')).toHaveAttribute('data-invalid', '');
  });

  it('does not render data-invalid by default', () => {
    const { getByRole } = render(<RadioGroup />);

    expect(getByRole('radiogroup')).not.toHaveAttribute('data-invalid');
  });

  it.each([
    [undefined, 'vertical'],
    ['vertical', 'vertical'],
    ['horizontal', 'horizontal'],
    ['horizontal-stacked', 'horizontal'],
  ] as const)('renders data-orientation for the %s layout', (layout, orientation) => {
    const { getByRole } = render(<RadioGroup layout={layout} />);
    const radiogroup = getByRole('radiogroup');

    expect(radiogroup).toHaveAttribute('data-orientation', orientation);
    expect(radiogroup).not.toHaveAttribute('layout');
  });

  it('places radio labels below their indicator in the horizontal-stacked layout', () => {
    const { getByRole } = render(
      <RadioGroup layout="horizontal-stacked">
        <Radio value="a" label="A" />
      </RadioGroup>,
    );

    expect(getByRole('radio').parentElement).toHaveAttribute('data-label-position', 'below');
  });
});
