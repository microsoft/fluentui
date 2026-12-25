import * as React from 'react';
import { render } from '@testing-library/react';
import { isConformant } from '../../testing/isConformant';
import { Rating } from './Rating';
import { RatingItem } from './RatingItem';
import { Field } from '../Field';

describe('Rating', () => {
  isConformant({
    Component: Rating,
    displayName: 'Rating',
  });

  it('renders a default state', () => {
    const { getByRole, getAllByRole } = render(
      <Rating max={5} defaultValue={3}>
        <RatingItem value={1} />
        <RatingItem value={2} />
        <RatingItem value={3} />
        <RatingItem value={4} />
        <RatingItem value={5} />
      </Rating>,
    );
    const radiogroup = getByRole('radiogroup');
    const radios = getAllByRole('radio');

    expect(radiogroup).toBeInTheDocument();
    expect(radios).toHaveLength(5);
  });

  it('checks the correct radio based on defaultValue', () => {
    const { getAllByRole } = render(
      <Rating max={5} defaultValue={3}>
        <RatingItem value={1} />
        <RatingItem value={2} />
        <RatingItem value={3} />
        <RatingItem value={4} />
        <RatingItem value={5} />
      </Rating>,
    );
    const radios = getAllByRole('radio') as HTMLInputElement[];

    expect(radios[2]).toBeChecked();
    expect(radios[0]).not.toBeChecked();
    expect(radios[4]).not.toBeChecked();
  });

  it('renders filled appearance for items up to the selected value', () => {
    const { container } = render(
      <Rating max={5} defaultValue={3}>
        <RatingItem value={1} />
        <RatingItem value={2} />
        <RatingItem value={3} />
        <RatingItem value={4} />
        <RatingItem value={5} />
      </Rating>,
    );
    const items = container.querySelectorAll('[data-appearance]');
    const appearances = Array.from(items).map(item => item.getAttribute('data-appearance'));

    expect(appearances).toEqual(['filled', 'filled', 'filled', 'outline', 'outline']);
  });

  it('renders default items for 1..max when children are omitted', () => {
    const { getAllByRole, rerender } = render(<Rating defaultValue={3} />);

    expect(getAllByRole('radio')).toHaveLength(5);
    expect((getAllByRole('radio') as HTMLInputElement[])[2]).toBeChecked();

    rerender(<Rating defaultValue={3} max={7} />);

    const radios = getAllByRole('radio') as HTMLInputElement[];
    expect(radios).toHaveLength(7);
    expect(radios.map(radio => radio.value)).toEqual(['1', '2', '3', '4', '5', '6', '7']);
  });

  it('renders no items when children are explicitly null', () => {
    const { getByRole, queryAllByRole } = render(<Rating aria-label="Rating">{null}</Rating>);

    expect(getByRole('radiogroup')).toBeInTheDocument();
    expect(queryAllByRole('radio')).toHaveLength(0);
  });

  it('does not render the max attribute on the root', () => {
    const { getByRole } = render(<Rating max={3} />);

    expect(getByRole('radiogroup')).not.toHaveAttribute('max');
  });

  it('integrates with Field', () => {
    const { getByRole, getByText } = render(
      <Field label="Satisfaction" validationMessage="Please rate" validationState="error" required>
        <Rating />
      </Field>,
    );
    const radiogroup = getByRole('radiogroup', { name: /Satisfaction/ });

    expect(radiogroup).toHaveAttribute('aria-describedby', getByText('Please rate').id);
    expect(radiogroup).toHaveAttribute('aria-invalid', 'true');
    expect(radiogroup).toHaveAttribute('aria-required', 'true');
    expect(radiogroup).toHaveAttribute('data-invalid', '');
  });

  it('does not set data-invalid when valid', () => {
    const { getByRole } = render(
      <Field label="Satisfaction">
        <Rating />
      </Field>,
    );

    expect(getByRole('radiogroup')).not.toHaveAttribute('aria-invalid');
    expect(getByRole('radiogroup')).not.toHaveAttribute('data-invalid');
  });
});
