import * as React from 'react';
import { render } from '@testing-library/react';
import { isConformant } from '../../testing/isConformant';
import { Persona } from './Persona';

describe('Persona', () => {
  isConformant({
    Component: Persona,
    displayName: 'Persona',
    requiredProps: { name: 'User' },
  });

  it('renders a default state', () => {
    const { getByRole, getByText } = render(
      <Persona name="John Doe" primaryText="John Doe" secondaryText="Software Engineer" />,
    );

    expect(getByRole('img', { name: 'John Doe' })).toBeInTheDocument();
    expect(getByText('John Doe')).toBeInTheDocument();
    expect(getByText('Software Engineer')).toBeInTheDocument();
  });

  it('renders the avatar after the text when textPosition is before', () => {
    const { container, getByText, getByRole } = render(
      <Persona name="John Doe" primaryText="John Doe" secondaryText="Software Engineer" textPosition="before" />,
    );

    const root = container.firstElementChild as HTMLElement;
    const primaryText = getByText('John Doe');
    const avatar = getByRole('img', { name: 'John Doe' });

    expect(root.firstElementChild).toBe(primaryText);
    expect(root.lastElementChild).toBe(avatar);
  });

  it('exposes the resolved number of text lines', () => {
    const { container, rerender } = render(<Persona name="User" />);
    expect(container.firstElementChild).toHaveAttribute('data-text-lines', '1');
    rerender(<Persona name="User" secondaryText="Role" tertiaryText="Team" />);
    expect(container.firstElementChild).toHaveAttribute('data-text-lines', '3');
  });

  it('does not leak the avatar prop onto the root element', () => {
    const { container } = render(<Persona name="John Doe" avatar={{ 'aria-label': 'x' }} />);

    expect(container.firstElementChild).not.toHaveAttribute('avatar');
  });
});
