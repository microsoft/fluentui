import * as React from 'react';
import { render } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { isConformant } from '../../testing/isConformant';
import { Drawer } from './Drawer';
import { InlineDrawer } from './InlineDrawer';
import { OverlayDrawer } from './OverlayDrawer';
import { DrawerBody } from './DrawerBody';
import { DrawerFooter } from './DrawerFooter';
import { DrawerHeader } from './DrawerHeader';
import { DrawerHeaderNavigation } from './DrawerHeaderNavigation';
import { DrawerHeaderTitle } from './DrawerHeaderTitle';
import { DrawerProvider, useDrawerContext } from './index';
import type { DrawerProps } from './Drawer.types';
import { Dialog, DialogSurface, DialogTitle } from '../Dialog';

describe('Drawer', () => {
  isConformant({
    Component: Drawer,
    displayName: 'Drawer',
    requiredProps: {
      children: 'Drawer content',
      open: true,
    },
  });

  it('renders an overlay drawer by default with headless Dialog semantics', () => {
    const result = render(<Drawer open>Default Drawer</Drawer>);
    const drawer = result.getByRole('dialog');

    expect(drawer).toBeInTheDocument();
    expect(drawer.tagName).toBe('DIALOG');
    expect(drawer).toHaveTextContent('Default Drawer');
    expect(drawer).toHaveAttribute('data-position', 'start');
  });

  it('renders an inline drawer when type is inline', () => {
    const result = render(
      <Drawer type="inline" open position="end">
        Inline Drawer
      </Drawer>,
    );
    const drawer = result.getByText('Inline Drawer');

    expect(drawer.tagName).toBe('DIV');
    expect(drawer).toHaveAttribute('data-open');
    expect(drawer).toHaveAttribute('data-position', 'end');
  });

  it('does not forward overlay-only props to an inline drawer', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    // Responsive drawers may switch `type` at runtime while keeping overlay props.
    const props = { type: 'inline', open: true, modalType: 'alert', onOpenChange: jest.fn() } as DrawerProps;
    const result = render(<Drawer {...props}>Inline Drawer</Drawer>);
    const drawer = result.getByText('Inline Drawer');

    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
    expect(drawer.tagName).toBe('DIV');
    expect(drawer).not.toHaveAttribute('modalType');
    expect(drawer).not.toHaveAttribute('modaltype');
  });

  it('supports a slot render function for the root', () => {
    const renderRoot = jest.fn((Component: React.ElementType, props: object) => (
      <section data-testid="wrapper">
        <Component {...props}>Inline content</Component>
      </section>
    ));
    const props = { type: 'inline', open: true, children: renderRoot } as unknown as DrawerProps;
    const result = render(<Drawer {...props} />);

    expect(renderRoot).toHaveBeenCalledTimes(1);
    expect(renderRoot).toHaveBeenCalledWith(InlineDrawer, expect.objectContaining({ open: true }));
    expect(result.getByTestId('wrapper')).toContainElement(result.getByText('Inline content'));
  });

  it('exposes the Drawer context through the headless API', () => {
    const ContextConsumer = () => {
      const { scrollState } = useDrawerContext();

      return <div>{scrollState}</div>;
    };

    const result = render(
      <DrawerProvider value={{ scrollState: 'middle', setScrollState: jest.fn() }}>
        <ContextConsumer />
      </DrawerProvider>,
    );

    expect(result.getByText('middle')).toBeInTheDocument();
  });
});

describe('OverlayDrawer', () => {
  it('does not render when closed and unmountOnClose is true', () => {
    const result = render(<OverlayDrawer>Closed Drawer</OverlayDrawer>);

    expect(result.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps the drawer mounted when unmountOnClose is false', () => {
    const result = render(<OverlayDrawer unmountOnClose={false}>Mounted Drawer</OverlayDrawer>);
    const drawer = result.getByText('Mounted Drawer').closest('dialog');

    expect(drawer).toBeInTheDocument();
    expect(drawer).not.toHaveAttribute('open');
  });

  it('wires DrawerHeaderTitle to the headless Dialog accessible name', () => {
    const result = render(
      <OverlayDrawer open>
        <DrawerHeader>
          <DrawerHeaderNavigation aria-label="Drawer navigation" />
          <DrawerHeaderTitle action={<button>Close</button>}>Drawer title</DrawerHeaderTitle>
        </DrawerHeader>
        <DrawerBody>Drawer body</DrawerBody>
        <DrawerFooter>Drawer footer</DrawerFooter>
      </OverlayDrawer>,
    );

    const drawer = result.getByRole('dialog', { name: 'Drawer title' });
    const title = result.getByRole('heading', { name: 'Drawer title' });

    expect(drawer).toBeInTheDocument();
    expect(drawer).toHaveAttribute('aria-labelledby', title.getAttribute('id'));
    expect(title.id).not.toBe('');
    expect(result.getByRole('navigation', { name: 'Drawer navigation' })).toBeInTheDocument();
    expect(result.getByText('Drawer body')).toBeInTheDocument();
    expect(result.getByText('Drawer footer')).toBeInTheDocument();
  });
});

describe('InlineDrawer', () => {
  it('renders children without Dialog semantics', () => {
    const result = render(
      <InlineDrawer open>
        <DrawerBody>Inline body</DrawerBody>
      </InlineDrawer>,
    );

    expect(result.queryByRole('dialog')).not.toBeInTheDocument();
    expect(result.getByText('Inline body')).toBeInTheDocument();
  });

  it('does not set id="" on DrawerHeaderTitle heading when outside of Dialog context', () => {
    const result = render(
      <InlineDrawer open>
        <DrawerHeader>
          <DrawerHeaderTitle>Inline title</DrawerHeaderTitle>
        </DrawerHeader>
      </InlineDrawer>,
    );

    const heading = result.getByRole('heading', { name: 'Inline title' });

    expect(heading).not.toHaveAttribute('id', '');
  });

  it('makes a closed drawer that stays mounted inert, and restores it when opened', () => {
    const ref = React.createRef<HTMLElement>();
    const result = render(
      <InlineDrawer ref={ref} unmountOnClose={false}>
        <button>Inside</button>
      </InlineDrawer>,
    );
    const drawer = result.getByText('Inside').parentElement!;

    expect(ref.current).toBe(drawer);
    expect(drawer).toHaveAttribute('aria-hidden', 'true');
    expect(drawer).toHaveAttribute('inert', '');
    expect(drawer).not.toHaveAttribute('hidden');

    result.rerender(
      <InlineDrawer ref={ref} unmountOnClose={false} open>
        <button>Inside</button>
      </InlineDrawer>,
    );

    expect(ref.current).toBe(drawer);
    expect(drawer).not.toHaveAttribute('aria-hidden');
    expect(drawer).not.toHaveAttribute('inert');

    result.rerender(
      <InlineDrawer ref={ref} unmountOnClose={false} open={false}>
        <button>Inside</button>
      </InlineDrawer>,
    );

    expect(drawer).toHaveAttribute('aria-hidden', 'true');
    expect(drawer).toHaveAttribute('inert', '');
  });

  it('does not make an open drawer inert', () => {
    const result = render(<InlineDrawer open>Open drawer</InlineDrawer>);

    expect(result.getByText('Open drawer')).not.toHaveAttribute('inert');
  });

  it('keeps a consumer inert added while closed when the drawer opens', () => {
    const result = render(<InlineDrawer unmountOnClose={false}>Drawer</InlineDrawer>);
    const drawer = result.getByText('Drawer');

    result.rerender(
      <InlineDrawer unmountOnClose={false} inert>
        Drawer
      </InlineDrawer>,
    );
    expect(drawer).toHaveAttribute('inert', '');

    result.rerender(
      <InlineDrawer unmountOnClose={false} inert open>
        Drawer
      </InlineDrawer>,
    );
    expect(drawer).not.toHaveAttribute('aria-hidden');
    expect(drawer).toHaveAttribute('inert', '');

    result.rerender(
      <InlineDrawer unmountOnClose={false} open>
        Drawer
      </InlineDrawer>,
    );
    expect(drawer).not.toHaveAttribute('inert');
  });

  it('stays inert when the consumer removes inert while closed', () => {
    const result = render(
      <InlineDrawer unmountOnClose={false} inert>
        Drawer
      </InlineDrawer>,
    );
    const drawer = result.getByText('Drawer');

    expect(drawer).toHaveAttribute('inert', '');

    result.rerender(<InlineDrawer unmountOnClose={false}>Drawer</InlineDrawer>);
    expect(drawer).toHaveAttribute('aria-hidden', 'true');
    expect(drawer).toHaveAttribute('inert', '');

    result.rerender(
      <InlineDrawer unmountOnClose={false} open>
        Drawer
      </InlineDrawer>,
    );
    expect(drawer).not.toHaveAttribute('inert');
  });

  it('makes a new root element inert when `as` changes while closed', () => {
    const result = render(
      <InlineDrawer unmountOnClose={false} as="div">
        Drawer
      </InlineDrawer>,
    );
    expect(result.getByText('Drawer').tagName).toBe('DIV');

    result.rerender(
      <InlineDrawer unmountOnClose={false} as="aside">
        Drawer
      </InlineDrawer>,
    );
    const drawer = result.getByText('Drawer');

    expect(drawer.tagName).toBe('ASIDE');
    expect(drawer).toHaveAttribute('aria-hidden', 'true');
    expect(drawer).toHaveAttribute('inert', '');
  });

  it('renders inert in the server markup of a closed drawer that stays mounted', () => {
    const container = document.createElement('div');
    container.innerHTML = renderToStaticMarkup(<InlineDrawer unmountOnClose={false}>Drawer</InlineDrawer>);
    const drawer = container.firstElementChild!;

    expect(drawer).toHaveAttribute('aria-hidden', 'true');
    expect(drawer).toHaveAttribute('inert', '');
  });

  it('keeps a consumer inert in the server markup of an open drawer', () => {
    const container = document.createElement('div');
    container.innerHTML = renderToStaticMarkup(
      <InlineDrawer open inert>
        Drawer
      </InlineDrawer>,
    );
    const drawer = container.firstElementChild!;

    expect(drawer).not.toHaveAttribute('aria-hidden');
    expect(drawer).toHaveAttribute('inert', '');
  });

  it('calls a callback ref with the element, and detaches it on unmount', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const calls: (HTMLElement | null)[] = [];
    const cleanup = jest.fn();
    const supportsRefCleanup = parseInt(React.version.split('.')[0], 10) >= 19;
    // React 18 warns in development when a callback ref returns a function, so cleanup is only returned on React 19+
    const callbackRef = jest.fn((node: HTMLElement | null) => {
      calls.push(node);
      return supportsRefCleanup ? cleanup : undefined;
    });
    const result = render(
      <InlineDrawer open ref={callbackRef}>
        Drawer
      </InlineDrawer>,
    );

    expect(calls).toEqual([result.getByText('Drawer')]);
    expect(consoleError).not.toHaveBeenCalled();

    result.unmount();
    consoleError.mockRestore();

    if (supportsRefCleanup) {
      // React 19 calls the cleanup function returned by the ref instead of calling the ref with `null`.
      expect(cleanup).toHaveBeenCalledTimes(1);
      expect(calls).toHaveLength(1);
    } else {
      expect(calls).toHaveLength(2);
      expect(calls[1]).toBeNull();
    }
  });
});

describe('DrawerHeaderTitle', () => {
  it('uses the dialogTitleId of the OverlayDrawer without an explicit heading id', () => {
    const result = render(
      <OverlayDrawer open>
        <DrawerHeaderTitle>Overlay title</DrawerHeaderTitle>
      </OverlayDrawer>,
    );
    const title = result.getByRole('heading', { name: 'Overlay title' });

    expect(title.id).not.toBe('');
    expect(result.getByRole('dialog')).toHaveAttribute('aria-labelledby', title.id);
  });

  it('keeps an explicit heading id inside an OverlayDrawer', () => {
    const result = render(
      <OverlayDrawer open>
        <DrawerHeaderTitle heading={{ id: 'custom-id' }}>Overlay title</DrawerHeaderTitle>
      </OverlayDrawer>,
    );

    expect(result.getByRole('heading', { name: 'Overlay title' })).toHaveAttribute('id', 'custom-id');
    expect(result.getByRole('dialog', { name: 'Overlay title' })).toHaveAttribute('aria-labelledby', 'custom-id');
  });

  it('falls back to the dialogTitleId when an explicit heading id is removed', () => {
    const result = render(
      <OverlayDrawer open>
        <DrawerHeaderTitle heading={{ id: 'custom-id' }}>Overlay title</DrawerHeaderTitle>
      </OverlayDrawer>,
    );

    result.rerender(
      <OverlayDrawer open>
        <DrawerHeaderTitle>Overlay title</DrawerHeaderTitle>
      </OverlayDrawer>,
    );
    const title = result.getByRole('heading', { name: 'Overlay title' });

    expect(title.id).not.toBe('custom-id');
    expect(result.getByRole('dialog', { name: 'Overlay title' })).toHaveAttribute('aria-labelledby', title.id);
  });

  it('does not override an explicit aria-label or aria-labelledby of the OverlayDrawer', () => {
    const result = render(
      <>
        <span id="external-label">External label</span>
        <OverlayDrawer open aria-labelledby="external-label">
          <DrawerHeaderTitle heading={{ id: 'custom-id' }}>Overlay title</DrawerHeaderTitle>
        </OverlayDrawer>
      </>,
    );

    expect(result.getByRole('dialog', { name: 'External label' })).toHaveAttribute('aria-labelledby', 'external-label');

    result.rerender(
      <OverlayDrawer open aria-label="Explicit label">
        <DrawerHeaderTitle heading={{ id: 'custom-id' }}>Overlay title</DrawerHeaderTitle>
      </OverlayDrawer>,
    );

    const drawer = result.getByRole('dialog', { name: 'Explicit label' });
    expect(drawer).toHaveAttribute('aria-label', 'Explicit label');
    expect(drawer).not.toHaveAttribute('aria-labelledby');
  });

  it('keeps an explicit heading id as the name when aria-labelledby is forwarded as undefined', () => {
    const result = render(
      <OverlayDrawer open aria-labelledby={undefined}>
        <DrawerHeaderTitle heading={{ id: 'custom-id' }}>Overlay title</DrawerHeaderTitle>
      </OverlayDrawer>,
    );

    expect(result.getByRole('dialog', { name: 'Overlay title' })).toHaveAttribute('aria-labelledby', 'custom-id');
  });

  it('keeps an explicit heading id as the name when aria-label is empty', () => {
    const result = render(
      <OverlayDrawer open aria-label="">
        <DrawerHeaderTitle heading={{ id: 'custom-id' }}>Overlay title</DrawerHeaderTitle>
      </OverlayDrawer>,
    );

    expect(result.getByRole('dialog', { name: 'Overlay title' })).toHaveAttribute('aria-labelledby', 'custom-id');
  });

  it('keeps the dialogTitleId as the name when aria-labelledby is forwarded as undefined', () => {
    const result = render(
      <OverlayDrawer open aria-labelledby={undefined}>
        <DrawerHeaderTitle>Overlay title</DrawerHeaderTitle>
      </OverlayDrawer>,
    );
    const title = result.getByRole('heading', { name: 'Overlay title' });

    expect(result.getByRole('dialog', { name: 'Overlay title' })).toHaveAttribute('aria-labelledby', title.id);
  });

  it('does not reuse the dialogTitleId of a Dialog an InlineDrawer is rendered in', () => {
    const result = render(
      <Dialog open>
        <DialogSurface>
          <DialogTitle>Dialog title</DialogTitle>
          <InlineDrawer open>
            <DrawerHeaderTitle>Inline title</DrawerHeaderTitle>
            <DrawerHeaderTitle heading={{ id: 'custom-id' }}>Custom inline title</DrawerHeaderTitle>
          </InlineDrawer>
        </DialogSurface>
      </Dialog>,
    );
    const dialogTitle = result.getByRole('heading', { name: 'Dialog title' });

    expect(dialogTitle.id).not.toBe('');
    expect(result.getByRole('dialog')).toHaveAttribute('aria-labelledby', dialogTitle.id);
    expect(result.getByRole('heading', { name: 'Inline title' })).not.toHaveAttribute('id');
    expect(result.getByRole('heading', { name: 'Custom inline title' })).toHaveAttribute('id', 'custom-id');
    expect(result.baseElement.querySelectorAll(`[id="${dialogTitle.id}"]`)).toHaveLength(1);
  });
});
