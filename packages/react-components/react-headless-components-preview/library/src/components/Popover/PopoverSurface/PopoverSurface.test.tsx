import * as React from 'react';
import { render, waitFor } from '@testing-library/react';
import { Popover } from '../Popover';
import { PopoverTrigger } from '../PopoverTrigger/PopoverTrigger';
import { PopoverSurface } from './PopoverSurface';
import { PopoverProvider } from '../popoverContext';
import type { PopoverContextValue } from '../Popover.types';

describe('PopoverSurface', () => {
  it('renders inside a custom context that omits registerSurfaceId', () => {
    const context: PopoverContextValue = {
      open: true,
      setOpen: () => null,
      toggleOpen: () => null,
      triggerRef: { current: null },
      contentRef: { current: null },
      arrowRef: { current: null },
      openOnContext: false,
      openOnHover: false,
      withArrow: false,
      inertTrapFocus: false,
      positioning: { targetRef: { current: null }, containerRef: { current: null } },
      surfaceId: 'surface-id',
    };

    const { getByText } = render(
      <PopoverProvider value={context}>
        <PopoverSurface id="custom">Surface content</PopoverSurface>
      </PopoverProvider>,
    );

    expect(getByText('Surface content')).toHaveAttribute('id', 'custom');
  });

  it('renders surface content', () => {
    const { getByText } = render(
      <Popover defaultOpen>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Surface content</PopoverSurface>
      </Popover>,
    );

    expect(getByText('Surface content')).toBeInTheDocument();
  });

  it('has role="group" by default', () => {
    const { getByRole } = render(
      <Popover defaultOpen>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Content</PopoverSurface>
      </Popover>,
    );

    expect(getByRole('group', { hidden: true }).tagName).toBe('DIALOG');
  });

  it('renders a dialog when focus trapping is enabled', () => {
    const { getByRole } = render(
      <Popover defaultOpen inertTrapFocus>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Content</PopoverSurface>
      </Popover>,
    );

    expect(getByRole('dialog', { hidden: true }).tagName).toBe('DIALOG');
  });

  it('allows the root element to be a div', () => {
    const { getByRole } = render(
      <Popover defaultOpen>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface as="div">Content</PopoverSurface>
      </Popover>,
    );

    expect(getByRole('group', { hidden: true }).tagName).toBe('DIV');
  });

  it('warns when a div root is used with focus trapping', () => {
    const consoleWarn = jest.spyOn(console, 'warn').mockImplementation();

    render(
      <Popover defaultOpen inertTrapFocus>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface as="div">Content</PopoverSurface>
      </Popover>,
    );

    expect(consoleWarn).toHaveBeenCalledWith(
      '@fluentui/react-headless-components-preview [PopoverSurface]: ' +
        '`as="div"` is incompatible with `Popover inertTrapFocus`. ' +
        'Use the default `dialog` element when focus trapping is enabled.',
    );

    consoleWarn.mockRestore();
  });

  it('does not warn when the default dialog root is used with focus trapping', () => {
    const consoleWarn = jest.spyOn(console, 'warn').mockImplementation();

    render(
      <Popover defaultOpen inertTrapFocus>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Content</PopoverSurface>
      </Popover>,
    );

    expect(consoleWarn).not.toHaveBeenCalled();

    consoleWarn.mockRestore();
  });

  it('has data-open attribute when open', () => {
    const { getByRole } = render(
      <Popover defaultOpen>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Content</PopoverSurface>
      </Popover>,
    );

    expect(getByRole('group', { hidden: true })).toHaveAttribute('data-open');
  });

  it('has popover="auto" attribute by default', () => {
    const { getByRole } = render(
      <Popover defaultOpen>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Content</PopoverSurface>
      </Popover>,
    );

    expect(getByRole('group', { hidden: true })).toHaveAttribute('popover', 'auto');
  });

  it('lets a consumer override the popover attribute', () => {
    const { getByRole } = render(
      <Popover defaultOpen>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface popover="manual">Content</PopoverSurface>
      </Popover>,
    );

    expect(getByRole('group', { hidden: true })).toHaveAttribute('popover', 'manual');
  });

  it('mirrors a browser-driven `toggle` event into onOpenChange', async () => {
    const onOpenChange = jest.fn();

    const { getByRole } = render(
      <Popover defaultOpen onOpenChange={onOpenChange}>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Content</PopoverSurface>
      </Popover>,
    );

    const surface = getByRole('group', { hidden: true });
    surface.hidePopover();

    await waitFor(() =>
      expect(onOpenChange).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ open: false })),
    );
  });

  it('renders arrow when withArrow is set', () => {
    const { getByRole } = render(
      <Popover defaultOpen withArrow>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Content</PopoverSurface>
      </Popover>,
    );

    expect(getByRole('group', { hidden: true }).querySelector('[data-arrow]')).toBeInTheDocument();
  });

  it('applies custom className', () => {
    const { getByRole } = render(
      <Popover defaultOpen>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface className="my-surface">Content</PopoverSurface>
      </Popover>,
    );

    expect(getByRole('group', { hidden: true })).toHaveClass('my-surface');
  });

  it('uses a custom id and keeps the trigger ARIA references linked to it', () => {
    const { getByRole, getByText } = render(
      <Popover open>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface id="user-provided-id">Content</PopoverSurface>
      </Popover>,
    );

    const surface = getByRole('group', { hidden: true });
    const trigger = getByText('Trigger');

    expect(surface.id).toBe('user-provided-id');
    expect(trigger).toHaveAttribute('aria-details', 'user-provided-id');
    expect(trigger).toHaveAttribute('aria-controls', 'user-provided-id');
  });

  it('prefers the PopoverSurface id over the Popover id', () => {
    const { getByRole, getByText } = render(
      <Popover open id="popover-id">
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface id="surface-id">Content</PopoverSurface>
      </Popover>,
    );

    expect(getByRole('group', { hidden: true }).id).toBe('surface-id');
    expect(getByText('Trigger')).toHaveAttribute('aria-controls', 'surface-id');
  });

  it('falls back to the generated id when the custom id is removed', () => {
    const renderPopover = (id?: string) => (
      <Popover open>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface id={id}>Content</PopoverSurface>
      </Popover>
    );
    const { getByRole, getByText, rerender } = render(renderPopover('user-provided-id'));

    rerender(renderPopover(undefined));

    const surface = getByRole('group', { hidden: true });
    expect(surface.id).not.toBe('user-provided-id');
    expect(surface.id).not.toBe('');
    expect(getByText('Trigger')).toHaveAttribute('aria-controls', surface.id);
  });
});
