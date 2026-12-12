import * as React from 'react';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { isConformant } from '../../testing/isConformant';
import { SplitButton } from './SplitButton';

describe('SplitButton', () => {
  isConformant({
    Component: SplitButton,
    displayName: 'SplitButton',
    requiredProps: { children: 'Action' },
  });

  it('renders both the primary action button and the menu button', () => {
    const { getAllByRole } = render(<SplitButton>This is a button</SplitButton>);
    const [primaryActionButton, menuButton] = getAllByRole('button');

    expect(primaryActionButton).toBeInTheDocument();
    expect(menuButton).toBeInTheDocument();
  });

  it('ships no default menu icon', () => {
    const { getAllByRole } = render(<SplitButton>This is a button</SplitButton>);
    const [, menuButton] = getAllByRole('button');

    expect(menuButton.querySelector('svg')).not.toBeInTheDocument();
  });

  it('renders a custom menuIcon slot', () => {
    const { getAllByRole } = render(
      <SplitButton menuIcon={<span data-testid="custom-menu-icon" />}>This is a button</SplitButton>,
    );
    const [, menuButton] = getAllByRole('button');

    expect(menuButton.querySelector('[data-testid="custom-menu-icon"]')).toBeInTheDocument();
  });

  it('labels the menu button using the primary action button id by default', () => {
    const { getAllByRole } = render(<SplitButton>This is a button</SplitButton>);
    const [primaryActionButton, menuButton] = getAllByRole('button');

    expect(menuButton).toHaveAttribute('aria-labelledby', primaryActionButton.id);
  });

  it('can trigger a function by clicking the primary action button', () => {
    const onClick = jest.fn();
    const { getAllByRole } = render(<SplitButton onClick={onClick}>This is a button</SplitButton>);
    const [primaryActionButton] = getAllByRole('button');

    userEvent.click(primaryActionButton);
    expect(onClick).toHaveBeenCalled();
  });

  it('propagates disabled to both child buttons via their own data-disabled attribute', () => {
    const { getAllByRole } = render(<SplitButton disabled>This is a button</SplitButton>);
    const [primaryActionButton, menuButton] = getAllByRole('button');

    expect(primaryActionButton).toHaveAttribute('data-disabled');
    expect(menuButton).toHaveAttribute('data-disabled');
  });

  it('propagates disabledFocusable to both child buttons via their own data-disabled-focusable attribute', () => {
    const { getAllByRole } = render(<SplitButton disabledFocusable>This is a button</SplitButton>);
    const [primaryActionButton, menuButton] = getAllByRole('button');

    expect(primaryActionButton).toHaveAttribute('data-disabled-focusable');
    expect(menuButton).toHaveAttribute('data-disabled-focusable');
  });

  it('allows an independent primaryActionButton override to win over propagated defaults', () => {
    const { getAllByRole } = render(
      <SplitButton disabled primaryActionButton={{ disabled: false }}>
        This is a button
      </SplitButton>,
    );
    const [primaryActionButton, menuButton] = getAllByRole('button');

    expect(primaryActionButton).not.toHaveAttribute('disabled');
    expect(menuButton).toHaveAttribute('disabled');
  });

  it('allows an independent menuButton override to win over propagated defaults', () => {
    const { getAllByRole } = render(
      <SplitButton disabled menuButton={{ disabled: false }}>
        This is a button
      </SplitButton>,
    );
    const [primaryActionButton, menuButton] = getAllByRole('button');

    expect(primaryActionButton).toHaveAttribute('disabled');
    expect(menuButton).not.toHaveAttribute('disabled');
  });

  it('emits wrapper-level data-disabled and data-disabled-focusable attributes', () => {
    const { container, rerender } = render(<SplitButton>This is a button</SplitButton>);
    const root = container.firstElementChild as HTMLElement;

    expect(root).not.toHaveAttribute('data-disabled');
    expect(root).not.toHaveAttribute('data-disabled-focusable');

    rerender(<SplitButton disabled>This is a button</SplitButton>);
    expect(root).toHaveAttribute('data-disabled', '');
    expect(root).not.toHaveAttribute('data-disabled-focusable');

    rerender(<SplitButton disabledFocusable>This is a button</SplitButton>);
    expect(root).not.toHaveAttribute('data-disabled');
    expect(root).toHaveAttribute('data-disabled-focusable', '');
  });

  it('forwards icon to the primary action button', () => {
    const { getAllByRole } = render(<SplitButton icon={<span data-testid="icon" />}>This is a button</SplitButton>);
    const [primaryActionButton] = getAllByRole('button');

    expect(primaryActionButton.querySelector('[data-testid="icon"]')).toBeInTheDocument();
  });

  it('forwards iconPosition to the primary action button', () => {
    const { getAllByRole } = render(
      <SplitButton icon={<span data-testid="icon" />} iconPosition="after">
        This is a button
      </SplitButton>,
    );
    const [primaryActionButton] = getAllByRole('button');
    const icon = primaryActionButton.querySelector('[data-testid="icon"]') as HTMLElement;

    expect(icon).toBeInTheDocument();
    expect(primaryActionButton.lastElementChild).toContainElement(icon);
  });

  it('allows a per-slot disabledFocusable override to win for primaryActionButton', () => {
    const { getAllByRole } = render(
      <SplitButton disabledFocusable primaryActionButton={{ disabledFocusable: false }}>
        This is a button
      </SplitButton>,
    );
    const [primaryActionButton, menuButton] = getAllByRole('button');

    expect(primaryActionButton).not.toHaveAttribute('data-disabled-focusable');
    expect(menuButton).toHaveAttribute('data-disabled-focusable');
  });

  it('allows a per-slot disabledFocusable override to win for menuButton', () => {
    const { getAllByRole } = render(
      <SplitButton disabledFocusable menuButton={{ disabledFocusable: false }}>
        This is a button
      </SplitButton>,
    );
    const [primaryActionButton, menuButton] = getAllByRole('button');

    expect(primaryActionButton).toHaveAttribute('data-disabled-focusable');
    expect(menuButton).not.toHaveAttribute('data-disabled-focusable');
  });
});
