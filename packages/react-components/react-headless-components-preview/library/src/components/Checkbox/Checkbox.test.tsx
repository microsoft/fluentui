import * as React from 'react';
import { render } from '@testing-library/react';
import { isConformant } from '../../testing/isConformant';
import { Field } from '../Field';
import { Checkbox } from './Checkbox';

describe('Checkbox', () => {
  isConformant({
    Component: Checkbox,
    displayName: 'Checkbox',
    primarySlot: 'input',
    requiredProps: { label: 'Checkbox' },
  });

  it('renders a default state', () => {
    const { getByRole, getByText } = render(<Checkbox defaultChecked label="Default Checkbox" />);
    const checkbox = getByRole('checkbox');

    expect(checkbox).toBeInTheDocument();
    expect(checkbox).toBeChecked();
    expect(getByText('Default Checkbox')).toBeInTheDocument();
  });

  it('renders with data-checked attribute when checked', () => {
    const { container } = render(<Checkbox defaultChecked label="Checked" />);
    const root = container.firstElementChild!;

    expect(root).toHaveAttribute('data-checked');
  });

  it('renders with data-disabled attribute when disabled', () => {
    const { container } = render(<Checkbox disabled label="Disabled" />);
    const root = container.firstElementChild!;

    expect(root).toHaveAttribute('data-disabled');
  });

  it('does not render the invalid disabled and required attributes on the native label', () => {
    const { container } = render(<Checkbox disabled required label="Label" />);
    const label = container.querySelector('label')!;

    expect(label).not.toHaveAttribute('disabled');
    expect(label).not.toHaveAttribute('required');
    expect(container.firstElementChild).toHaveAttribute('data-disabled');
    expect(container.querySelector('input')).toBeRequired();
  });

  it('renders data-invalid on the root when aria-invalid is set', () => {
    const { getByRole, rerender } = render(<Checkbox aria-invalid label="Checkbox" />);
    const root = getByRole('checkbox').parentElement!;

    expect(root).toHaveAttribute('data-invalid', '');

    rerender(<Checkbox aria-invalid="false" label="Checkbox" />);
    expect(root).not.toHaveAttribute('data-invalid');

    rerender(<Checkbox aria-invalid="grammar" label="Checkbox" />);
    expect(root).not.toHaveAttribute('data-invalid');
    expect(getByRole('checkbox')).toHaveAttribute('aria-invalid', 'grammar');
  });

  it('renders data-invalid on the root inside an error Field', () => {
    const { getByRole } = render(
      <Field label="Field" validationState="error">
        <Checkbox label="Checkbox" />
      </Field>,
    );

    expect(getByRole('checkbox').parentElement).toHaveAttribute('data-invalid', '');
  });

  it('does not render data-invalid by default', () => {
    const { getByRole } = render(<Checkbox label="Checkbox" />);

    expect(getByRole('checkbox').parentElement).not.toHaveAttribute('data-invalid');
  });
});
