import * as React from 'react';
import { render } from '@testing-library/react';
import { isConformant } from '../../testing/isConformant';
import { Field } from '../Field';
import { Slider } from './Slider';

describe('Slider', () => {
  isConformant({
    Component: Slider,
    displayName: 'Slider',
    primarySlot: 'input',
    requiredProps: { 'aria-label': 'Value' },
  });

  it('renders a default state', () => {
    const { getByRole } = render(<Slider defaultValue={0.5} />);
    const slider = getByRole('slider');

    expect(slider).toBeInTheDocument();
    expect(slider).toHaveAttribute('type', 'range');
    expect(slider).toHaveValue('0.5');
  });

  it('renders with data-disabled when disabled', () => {
    const { container } = render(<Slider disabled defaultValue={0.5} />);
    const root = container.firstElementChild!;

    expect(root).toHaveAttribute('data-disabled');
  });

  it('renders with data-orientation="vertical" when vertical', () => {
    const { container } = render(<Slider vertical defaultValue={0.5} />);
    const root = container.firstElementChild!;

    expect(root).not.toHaveAttribute('data-vertical');
    expect(root).toHaveAttribute('data-orientation', 'vertical');
  });

  it('renders with horizontal data-orientation by default', () => {
    const { container } = render(<Slider defaultValue={0.5} />);

    expect(container.firstElementChild).toHaveAttribute('data-orientation', 'horizontal');
  });

  it('renders data-invalid on the root when aria-invalid is set', () => {
    const { getByRole, rerender } = render(<Slider aria-invalid />);
    const root = getByRole('slider').parentElement!;

    expect(root).toHaveAttribute('data-invalid', '');

    rerender(<Slider aria-invalid="false" />);
    expect(root).not.toHaveAttribute('data-invalid');

    rerender(<Slider aria-invalid="grammar" />);
    expect(root).not.toHaveAttribute('data-invalid');
    expect(getByRole('slider')).toHaveAttribute('aria-invalid', 'grammar');
  });

  it('renders data-invalid on the root inside an error Field', () => {
    const { getByRole } = render(
      <Field label="Field" validationState="error">
        <Slider />
      </Field>,
    );

    expect(getByRole('slider').parentElement).toHaveAttribute('data-invalid', '');
  });

  it('does not render data-invalid by default', () => {
    const { getByRole } = render(<Slider />);

    expect(getByRole('slider').parentElement).not.toHaveAttribute('data-invalid');
  });
});
