import * as React from 'react';
import { createPortal } from 'react-dom';
import { fireEvent, render } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { JSXElement } from '@fluentui/react-utilities';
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

describe('OverlayDrawer accessible name when shown', () => {
  type LabelSnapshot = {
    testId: string | null;
    labelledBy: string | null;
    label: string | null;
    labelText: string | null;
  };

  const getLabelSnapshot = (element: HTMLElement): LabelSnapshot => {
    const labelledBy = element.getAttribute('aria-labelledby');

    return {
      testId: element.getAttribute('data-testid'),
      labelledBy,
      label: element.getAttribute('aria-label'),
      labelText: labelledBy ? element.ownerDocument.getElementById(labelledBy)?.textContent ?? null : null,
    };
  };

  const restoreFns: (() => void)[] = [];

  /**
   * Records the accessible name of each surface at the moment it enters the top layer, which is when the browser moves
   * the initial focus into it.
   */
  const recordLabelsWhenShown = (): LabelSnapshot[] => {
    const snapshots: LabelSnapshot[] = [];
    const showModal = HTMLDialogElement.prototype.showModal;

    jest.spyOn(HTMLDialogElement.prototype, 'showModal').mockImplementation(function (this: HTMLDialogElement) {
      snapshots.push(getLabelSnapshot(this));
      showModal.call(this);
    });

    // The popover polyfill defines a configurable, non-writable `showPopover`, which `jest.spyOn` cannot replace.
    const showPopoverDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'showPopover');
    const showPopover = HTMLElement.prototype.showPopover;
    Object.defineProperty(HTMLElement.prototype, 'showPopover', {
      configurable: true,
      value(this: HTMLElement) {
        snapshots.push(getLabelSnapshot(this));
        showPopover.call(this);
      },
    });
    restoreFns.push(() => {
      if (showPopoverDescriptor) {
        Object.defineProperty(HTMLElement.prototype, 'showPopover', showPopoverDescriptor);
      } else {
        delete (HTMLElement.prototype as Partial<HTMLElement>).showPopover;
      }
    });

    return snapshots;
  };

  const getDrawer = (result: ReturnType<typeof render>, testId = 'drawer') => result.getByTestId(testId);

  afterEach(() => {
    restoreFns.splice(0).forEach(restore => restore());
    jest.restoreAllMocks();
  });

  it.each(['modal', 'alert', 'non-modal'] as const)(
    'labels an initially open %s drawer with an explicit heading id before it is shown',
    modalType => {
      const snapshots = recordLabelsWhenShown();
      const result = render(
        <OverlayDrawer open modalType={modalType} data-testid="drawer">
          <DrawerHeaderTitle heading={{ id: 'custom-id' }}>Overlay title</DrawerHeaderTitle>
        </OverlayDrawer>,
      );

      expect(snapshots).toEqual([
        { testId: 'drawer', labelledBy: 'custom-id', label: null, labelText: 'Overlay title' },
      ]);
      expect(getDrawer(result)).toHaveAttribute('aria-labelledby', 'custom-id');
    },
  );

  it('labels an initially open drawer with an explicit heading id before it is shown in StrictMode', () => {
    const snapshots = recordLabelsWhenShown();
    const result = render(
      <React.StrictMode>
        <OverlayDrawer open data-testid="drawer">
          <DrawerHeaderTitle heading={{ id: 'custom-id' }}>Overlay title</DrawerHeaderTitle>
        </OverlayDrawer>
      </React.StrictMode>,
    );

    expect(snapshots).toEqual([{ testId: 'drawer', labelledBy: 'custom-id', label: null, labelText: 'Overlay title' }]);
    expect(getDrawer(result)).toHaveAttribute('aria-labelledby', 'custom-id');
  });

  it('labels an initially open drawer with the dialogTitleId before it is shown', () => {
    const snapshots = recordLabelsWhenShown();
    const result = render(
      <OverlayDrawer open data-testid="drawer">
        <DrawerHeaderTitle>Overlay title</DrawerHeaderTitle>
      </OverlayDrawer>,
    );
    const title = result.getByRole('heading', { name: 'Overlay title' });

    expect(title.id).not.toBe('');
    expect(snapshots).toEqual([{ testId: 'drawer', labelledBy: title.id, label: null, labelText: 'Overlay title' }]);
  });

  describe('kept mounted', () => {
    it('labels the drawer with an explicit heading id when it opens', () => {
      const snapshots = recordLabelsWhenShown();
      const result = render(
        <OverlayDrawer unmountOnClose={false} data-testid="drawer">
          <DrawerHeaderTitle heading={{ id: 'custom-id' }}>Overlay title</DrawerHeaderTitle>
        </OverlayDrawer>,
      );

      expect(snapshots).toHaveLength(0);
      expect(getDrawer(result)).toHaveAttribute('aria-labelledby', 'custom-id');

      result.rerender(
        <OverlayDrawer open unmountOnClose={false} data-testid="drawer">
          <DrawerHeaderTitle heading={{ id: 'custom-id' }}>Overlay title</DrawerHeaderTitle>
        </OverlayDrawer>,
      );

      expect(snapshots).toEqual([
        { testId: 'drawer', labelledBy: 'custom-id', label: null, labelText: 'Overlay title' },
      ]);
    });

    it('falls back to the dialogTitleId when it opens while the explicit heading id is removed', () => {
      const snapshots = recordLabelsWhenShown();
      const result = render(
        <OverlayDrawer unmountOnClose={false} data-testid="drawer">
          <DrawerHeaderTitle heading={{ id: 'custom-id' }}>Overlay title</DrawerHeaderTitle>
        </OverlayDrawer>,
      );

      result.rerender(
        <OverlayDrawer open unmountOnClose={false} data-testid="drawer">
          <DrawerHeaderTitle>Overlay title</DrawerHeaderTitle>
        </OverlayDrawer>,
      );
      const title = result.getByRole('heading', { name: 'Overlay title' });

      expect(title.id).not.toBe('custom-id');
      expect(snapshots).toEqual([{ testId: 'drawer', labelledBy: title.id, label: null, labelText: 'Overlay title' }]);
      expect(getDrawer(result)).toHaveAttribute('aria-labelledby', title.id);
    });

    it('falls back to the dialogTitleId when it opens while aria-label and the explicit heading id are removed', () => {
      const snapshots = recordLabelsWhenShown();
      const result = render(
        <OverlayDrawer unmountOnClose={false} aria-label="Explicit label" data-testid="drawer">
          <DrawerHeaderTitle heading={{ id: 'custom-id' }}>Overlay title</DrawerHeaderTitle>
        </OverlayDrawer>,
      );

      expect(getDrawer(result)).not.toHaveAttribute('aria-labelledby');

      result.rerender(
        <OverlayDrawer open unmountOnClose={false} data-testid="drawer">
          <DrawerHeaderTitle>Overlay title</DrawerHeaderTitle>
        </OverlayDrawer>,
      );
      const title = result.getByRole('heading', { name: 'Overlay title' });

      expect(snapshots).toEqual([{ testId: 'drawer', labelledBy: title.id, label: null, labelText: 'Overlay title' }]);
      expect(getDrawer(result)).toHaveAttribute('aria-labelledby', title.id);
    });

    it('falls back to the DialogTitle when it opens while DrawerHeaderTitle is swapped for it', () => {
      const snapshots = recordLabelsWhenShown();
      const result = render(
        <OverlayDrawer unmountOnClose={false} data-testid="drawer">
          <DrawerHeaderTitle heading={{ id: 'custom-id' }}>Overlay title</DrawerHeaderTitle>
        </OverlayDrawer>,
      );

      result.rerender(
        <OverlayDrawer open unmountOnClose={false} data-testid="drawer">
          <DialogTitle>Dialog title</DialogTitle>
        </OverlayDrawer>,
      );
      const title = result.getByRole('heading', { name: 'Dialog title' });

      expect(title.id).not.toBe('');
      expect(snapshots).toEqual([{ testId: 'drawer', labelledBy: title.id, label: null, labelText: 'Dialog title' }]);
      expect(getDrawer(result)).toHaveAttribute('aria-labelledby', title.id);
    });

    it('keeps an aria-labelledby added when it opens while DrawerHeaderTitle is removed', () => {
      const snapshots = recordLabelsWhenShown();
      const result = render(
        <>
          <span id="external-label">External label</span>
          <OverlayDrawer unmountOnClose={false} data-testid="drawer">
            <DrawerHeaderTitle heading={{ id: 'custom-id' }}>Overlay title</DrawerHeaderTitle>
          </OverlayDrawer>
        </>,
      );

      result.rerender(
        <>
          <span id="external-label">External label</span>
          <OverlayDrawer open unmountOnClose={false} aria-labelledby="external-label" data-testid="drawer">
            Content
          </OverlayDrawer>
        </>,
      );

      expect(snapshots).toEqual([
        { testId: 'drawer', labelledBy: 'external-label', label: null, labelText: 'External label' },
      ]);
      expect(getDrawer(result)).toHaveAttribute('aria-labelledby', 'external-label');
    });

    it('keeps an aria-label added when it opens while DrawerHeaderTitle is removed', () => {
      const snapshots = recordLabelsWhenShown();
      const result = render(
        <OverlayDrawer unmountOnClose={false} data-testid="drawer">
          <DrawerHeaderTitle heading={{ id: 'custom-id' }}>Overlay title</DrawerHeaderTitle>
        </OverlayDrawer>,
      );

      result.rerender(
        <OverlayDrawer open unmountOnClose={false} aria-label="Explicit label" data-testid="drawer">
          Content
        </OverlayDrawer>,
      );

      expect(snapshots).toEqual([{ testId: 'drawer', labelledBy: null, label: 'Explicit label', labelText: null }]);
      expect(getDrawer(result)).not.toHaveAttribute('aria-labelledby');
    });
  });

  it('uses the latest mounted explicit heading id, including duplicate ids', () => {
    const renderTitles = (titles: [key: string, id?: string][]) => (
      <OverlayDrawer open data-testid="drawer">
        {titles.map(([key, id]) => (
          <DrawerHeaderTitle key={key} heading={id ? { id } : undefined}>
            {`Title ${key}`}
          </DrawerHeaderTitle>
        ))}
      </OverlayDrawer>
    );
    const snapshots = recordLabelsWhenShown();
    const result = render(renderTitles([['generated'], ['a', 'a-id'], ['b1', 'b-id'], ['b2', 'b-id']]));
    const drawer = getDrawer(result);
    const generatedId = result.getByRole('heading', { name: 'Title generated' }).id;

    expect(snapshots).toEqual([{ testId: 'drawer', labelledBy: 'b-id', label: null, labelText: 'Title b1' }]);

    result.rerender(renderTitles([['generated'], ['a', 'a-id'], ['b1', 'b-id']]));
    expect(drawer).toHaveAttribute('aria-labelledby', 'b-id');

    result.rerender(renderTitles([['generated'], ['a', 'a-id']]));
    expect(drawer).toHaveAttribute('aria-labelledby', 'a-id');

    result.rerender(renderTitles([['generated']]));
    expect(drawer).toHaveAttribute('aria-labelledby', generatedId);

    result.rerender(renderTitles([['generated'], ['c', 'c-id']]));
    expect(drawer).toHaveAttribute('aria-labelledby', 'c-id');
  });

  it('follows an explicit heading id that changes without the OverlayDrawer re-rendering', () => {
    const ToggleableTitle = () => {
      const [id, setId] = React.useState<string | undefined>('custom-id');

      return (
        <>
          <button onClick={() => setId(current => (current === 'custom-id' ? undefined : 'custom-id'))}>Toggle</button>
          <button onClick={() => setId('other-id')}>Change</button>
          <DrawerHeaderTitle heading={id ? { id } : undefined}>Overlay title</DrawerHeaderTitle>
        </>
      );
    };
    const snapshots = recordLabelsWhenShown();
    const result = render(
      <OverlayDrawer open data-testid="drawer">
        <ToggleableTitle />
      </OverlayDrawer>,
    );
    const drawer = getDrawer(result);

    expect(snapshots).toEqual([{ testId: 'drawer', labelledBy: 'custom-id', label: null, labelText: 'Overlay title' }]);

    fireEvent.click(result.getByRole('button', { name: 'Toggle' }));
    const title = result.getByRole('heading', { name: 'Overlay title' });
    expect(title.id).not.toBe('custom-id');
    expect(drawer).toHaveAttribute('aria-labelledby', title.id);

    fireEvent.click(result.getByRole('button', { name: 'Toggle' }));
    expect(drawer).toHaveAttribute('aria-labelledby', 'custom-id');

    fireEvent.click(result.getByRole('button', { name: 'Change' }));
    expect(drawer).toHaveAttribute('aria-labelledby', 'other-id');
    expect(snapshots).toHaveLength(1);
  });

  it('keeps an aria-labelledby set by a root slot render function', () => {
    const renderDrawer = (labelledBy: string | undefined, titleIds: string[]) => (
      <>
        <span id="external-label">External label</span>
        <OverlayDrawer open data-testid="drawer">
          {(Component: React.ElementType, props: object) => (
            <Component {...props} {...(labelledBy && { 'aria-labelledby': labelledBy })}>
              {titleIds.map(id => (
                <DrawerHeaderTitle key={id} heading={{ id }}>
                  {`Title ${id}`}
                </DrawerHeaderTitle>
              ))}
            </Component>
          )}
        </OverlayDrawer>
      </>
    );
    const snapshots = recordLabelsWhenShown();
    const result = render(renderDrawer('external-label', ['first']));
    const drawer = getDrawer(result);

    expect(snapshots).toEqual([
      { testId: 'drawer', labelledBy: 'external-label', label: null, labelText: 'External label' },
    ]);
    expect(drawer).toHaveAttribute('aria-labelledby', 'external-label');

    result.rerender(renderDrawer(undefined, ['first']));
    expect(drawer).toHaveAttribute('aria-labelledby', 'first');

    // The render function now selects the auto-registered title, while a later title registers.
    result.rerender(renderDrawer('first', ['first', 'second']));
    expect(drawer).toHaveAttribute('aria-labelledby', 'first');

    result.rerender(renderDrawer(undefined, ['first', 'second']));
    expect(drawer).toHaveAttribute('aria-labelledby', 'second');

    result.rerender(renderDrawer('external-label', ['first', 'second']));
    expect(drawer).toHaveAttribute('aria-labelledby', 'external-label');
    expect(snapshots).toHaveLength(1);
  });

  it('keeps an aria-label set by a root slot render function when it is shown', () => {
    const snapshots = recordLabelsWhenShown();
    const result = render(
      <OverlayDrawer open data-testid="drawer">
        {(Component: React.ElementType, props: object) => (
          <Component {...props} aria-label="Render function label">
            <DrawerHeaderTitle heading={{ id: 'custom-id' }}>Overlay title</DrawerHeaderTitle>
          </Component>
        )}
      </OverlayDrawer>,
    );

    expect(snapshots).toEqual([
      { testId: 'drawer', labelledBy: null, label: 'Render function label', labelText: null },
    ]);
    expect(getDrawer(result)).not.toHaveAttribute('aria-labelledby');
  });

  it.each([
    ['no aria-labelledby', {}],
    ['aria-labelledby forwarded as undefined', { 'aria-labelledby': undefined }],
    ['an empty aria-labelledby', { 'aria-labelledby': '' }],
  ])(
    'labels a DialogSurface that a root slot render function renders instead with an explicit heading id (%s)',
    (_, labelProps) => {
      const result = render(
        <OverlayDrawer open {...labelProps}>
          {(_Component: React.ElementType, props: object) => (
            <DialogSurface {...props} data-testid="drawer">
              <DrawerHeaderTitle heading={{ id: 'custom-id' }}>Overlay title</DrawerHeaderTitle>
            </DialogSurface>
          )}
        </OverlayDrawer>,
      );

      expect(result.getByRole('heading', { name: 'Overlay title' })).toHaveAttribute('id', 'custom-id');
      expect(result.getByRole('dialog', { name: 'Overlay title' })).toHaveAttribute('aria-labelledby', 'custom-id');
    },
  );

  it.each([
    ['no aria-labelledby', {}],
    ['aria-labelledby forwarded as undefined', { 'aria-labelledby': undefined }],
    ['an empty aria-labelledby', { 'aria-labelledby': '' }],
    ['an aria-label', { 'aria-label': 'Explicit label' }],
  ])('passes no aria-labelledby to a root slot render function for %s', (_, labelProps) => {
    const rootProps: object[] = [];
    render(
      <OverlayDrawer open {...labelProps}>
        {(Component: React.ElementType, props: object) => {
          rootProps.push(props);

          return (
            <Component {...props}>
              <DrawerHeaderTitle heading={{ id: 'custom-id' }}>Overlay title</DrawerHeaderTitle>
            </Component>
          );
        }}
      </OverlayDrawer>,
    );

    expect(rootProps.length).toBeGreaterThan(0);
    rootProps.forEach(props => expect(props).not.toHaveProperty('aria-labelledby'));
  });

  describe('native dialog slot render function', () => {
    type NativeDialogRender = (NativeDialog: React.ElementType, dialogProps: Record<string, unknown>) => JSXElement;

    const renderWithNativeDialog = (renderNativeDialog: NativeDialogRender, drawerProps: object = {}) => (
      <>
        <span id="external">External label</span>
        <OverlayDrawer open data-testid="drawer" {...drawerProps}>
          {(Surface: React.ElementType, surfaceProps: object) => (
            <Surface {...surfaceProps}>{renderNativeDialog}</Surface>
          )}
        </OverlayDrawer>
      </>
    );
    const title = <DrawerHeaderTitle heading={{ id: 'custom-id' }}>Overlay title</DrawerHeaderTitle>;

    it('keeps the aria-labelledby it sets', () => {
      const snapshots = recordLabelsWhenShown();
      const result = render(
        renderWithNativeDialog((NativeDialog, dialogProps) => (
          <NativeDialog {...dialogProps} aria-labelledby="external">
            {title}
          </NativeDialog>
        )),
      );

      expect(snapshots).toEqual([
        { testId: 'drawer', labelledBy: 'external', label: null, labelText: 'External label' },
      ]);
      expect(getDrawer(result)).toHaveAttribute('aria-labelledby', 'external');
    });

    it('keeps the aria-label it sets', () => {
      const snapshots = recordLabelsWhenShown();
      const result = render(
        renderWithNativeDialog((NativeDialog, { 'aria-labelledby': _, ...dialogProps }) => (
          <NativeDialog {...dialogProps} aria-label="External">
            {title}
          </NativeDialog>
        )),
      );

      expect(snapshots).toEqual([{ testId: 'drawer', labelledBy: null, label: 'External', labelText: null }]);
      expect(getDrawer(result)).toHaveAttribute('aria-label', 'External');
      expect(getDrawer(result)).not.toHaveAttribute('aria-labelledby');
    });

    it('keeps the aria-labelledby it sets while the OverlayDrawer has an aria-label', () => {
      const snapshots = recordLabelsWhenShown();
      const result = render(
        renderWithNativeDialog(
          (NativeDialog, dialogProps) => (
            <NativeDialog {...dialogProps} aria-labelledby="external">
              {title}
            </NativeDialog>
          ),
          { 'aria-label': 'Explicit label' },
        ),
      );

      expect(snapshots).toEqual([
        { testId: 'drawer', labelledBy: 'external', label: 'Explicit label', labelText: 'External label' },
      ]);
      expect(getDrawer(result)).toHaveAttribute('aria-labelledby', 'external');
    });

    it('keeps the aria-labelledby it sets to an explicit heading id that changes', () => {
      const renderDrawer = (headingId: string, drawerProps: object) =>
        renderWithNativeDialog(
          (NativeDialog, dialogProps) => (
            <NativeDialog {...dialogProps} aria-labelledby="custom-id">
              <DrawerHeaderTitle heading={{ id: headingId }}>Overlay title</DrawerHeaderTitle>
            </NativeDialog>
          ),
          drawerProps,
        );
      const result = render(renderDrawer('custom-id', {}));
      const drawer = getDrawer(result);

      expect(drawer).toHaveAttribute('aria-labelledby', 'custom-id');

      result.rerender(renderDrawer('other-id', {}));
      expect(drawer).toHaveAttribute('aria-labelledby', 'custom-id');
      result.unmount();

      // Kept mounted, it opens while the explicit heading id changes.
      const keptMounted = render(renderDrawer('custom-id', { open: false, unmountOnClose: false }));
      const keptMountedDrawer = getDrawer(keptMounted);
      expect(keptMountedDrawer).toHaveAttribute('aria-labelledby', 'custom-id');

      keptMounted.rerender(renderDrawer('other-id', { unmountOnClose: false }));
      expect(keptMountedDrawer).toHaveAttribute('aria-labelledby', 'custom-id');
    });

    it('is labelled by an explicit heading id when it passes the props through', () => {
      const snapshots = recordLabelsWhenShown();
      const result = render(
        renderWithNativeDialog((NativeDialog, dialogProps) => (
          <NativeDialog {...dialogProps} data-native="">
            {title}
          </NativeDialog>
        )),
      );

      expect(snapshots).toEqual([
        { testId: 'drawer', labelledBy: 'custom-id', label: null, labelText: 'Overlay title' },
      ]);
      expect(getDrawer(result)).toHaveAttribute('aria-labelledby', 'custom-id');
    });
  });

  it('is not labelled by a DrawerHeaderTitle of a Dialog nested in it', () => {
    const snapshots = recordLabelsWhenShown();
    const result = render(
      <OverlayDrawer open data-testid="drawer">
        <DrawerHeaderTitle>Drawer title</DrawerHeaderTitle>
        <Dialog open>
          <DialogSurface data-testid="nested-dialog">
            <DialogTitle>Nested dialog title</DialogTitle>
            <DrawerHeaderTitle>Nested drawer title</DrawerHeaderTitle>
            <DrawerHeaderTitle heading={{ id: 'nested-custom-id' }}>Nested custom title</DrawerHeaderTitle>
            {createPortal(
              <DrawerHeaderTitle heading={{ id: 'portaled-custom-id' }}>Portaled custom title</DrawerHeaderTitle>,
              document.body,
            )}
          </DialogSurface>
        </Dialog>
      </OverlayDrawer>,
    );
    const drawerTitle = result.getByRole('heading', { name: 'Drawer title' });
    const nestedDialogTitle = result.getByRole('heading', { name: 'Nested dialog title' });

    expect(snapshots).toEqual([
      // The nested Dialog is shown first, its layout effects run before the ones of the drawer it is rendered in.
      {
        testId: 'nested-dialog',
        labelledBy: nestedDialogTitle.id,
        label: null,
        labelText: 'Nested dialog title',
      },
      { testId: 'drawer', labelledBy: drawerTitle.id, label: null, labelText: 'Drawer title' },
    ]);
    expect(getDrawer(result)).toHaveAttribute('aria-labelledby', drawerTitle.id);
    expect(result.getByTestId('nested-dialog')).toHaveAttribute('aria-labelledby', nestedDialogTitle.id);
    expect(result.getByRole('heading', { name: 'Nested drawer title' })).not.toHaveAttribute('id');
    expect(result.getByRole('heading', { name: 'Nested custom title' })).toHaveAttribute('id', 'nested-custom-id');
    expect(result.baseElement.querySelectorAll(`[id="${drawerTitle.id}"]`)).toHaveLength(1);
    expect(result.baseElement.querySelectorAll(`[id="${nestedDialogTitle.id}"]`)).toHaveLength(1);
  });

  it('labels an OverlayDrawer nested in a Dialog with its own DrawerHeaderTitle', () => {
    const snapshots = recordLabelsWhenShown();
    const result = render(
      <Dialog open>
        <DialogSurface data-testid="dialog">
          <DialogTitle>Dialog title</DialogTitle>
          <OverlayDrawer open data-testid="drawer">
            <DrawerHeaderTitle>Drawer title</DrawerHeaderTitle>
          </OverlayDrawer>
          <OverlayDrawer open data-testid="custom-drawer">
            <DrawerHeaderTitle heading={{ id: 'custom-id' }}>Custom drawer title</DrawerHeaderTitle>
          </OverlayDrawer>
        </DialogSurface>
      </Dialog>,
    );
    const dialogTitle = result.getByRole('heading', { name: 'Dialog title' });
    const drawerTitle = result.getByRole('heading', { name: 'Drawer title' });

    expect(drawerTitle.id).not.toBe('');
    expect(drawerTitle.id).not.toBe(dialogTitle.id);
    expect(snapshots).toEqual([
      { testId: 'drawer', labelledBy: drawerTitle.id, label: null, labelText: 'Drawer title' },
      { testId: 'custom-drawer', labelledBy: 'custom-id', label: null, labelText: 'Custom drawer title' },
      { testId: 'dialog', labelledBy: dialogTitle.id, label: null, labelText: 'Dialog title' },
    ]);
  });

  it('labels nested OverlayDrawers with their own DrawerHeaderTitle', () => {
    const snapshots = recordLabelsWhenShown();
    render(
      <OverlayDrawer open data-testid="outer-drawer">
        <DrawerHeaderTitle heading={{ id: 'outer-id' }}>Outer title</DrawerHeaderTitle>
        <OverlayDrawer open data-testid="inner-drawer">
          <DrawerHeaderTitle heading={{ id: 'inner-id' }}>Inner title</DrawerHeaderTitle>
        </OverlayDrawer>
      </OverlayDrawer>,
    );

    expect(snapshots).toEqual([
      { testId: 'inner-drawer', labelledBy: 'inner-id', label: null, labelText: 'Inner title' },
      { testId: 'outer-drawer', labelledBy: 'outer-id', label: null, labelText: 'Outer title' },
    ]);
  });

  it('is not labelled by a DrawerHeaderTitle of an InlineDrawer nested in it', () => {
    const snapshots = recordLabelsWhenShown();
    const result = render(
      <OverlayDrawer open data-testid="drawer">
        <DrawerHeaderTitle heading={{ id: 'custom-id' }}>Drawer title</DrawerHeaderTitle>
        <InlineDrawer open>
          <DrawerHeaderTitle>Inline title</DrawerHeaderTitle>
          <DrawerHeaderTitle heading={{ id: 'inline-id' }}>Inline custom title</DrawerHeaderTitle>
        </InlineDrawer>
      </OverlayDrawer>,
    );

    expect(snapshots).toEqual([{ testId: 'drawer', labelledBy: 'custom-id', label: null, labelText: 'Drawer title' }]);
    expect(result.getByRole('heading', { name: 'Inline title' })).not.toHaveAttribute('id');
    expect(getDrawer(result)).toHaveAttribute('aria-labelledby', 'custom-id');
  });

  it('keeps the ref attached when aria-label toggles', () => {
    const calls: (HTMLDialogElement | null)[] = [];
    const callbackRef = (node: HTMLDialogElement | null) => {
      calls.push(node);
    };
    const objectRef = React.createRef<HTMLDialogElement>();
    const renderDrawer = (label?: string) => (
      <>
        <OverlayDrawer open ref={callbackRef} aria-label={label} data-testid="drawer">
          <DrawerHeaderTitle heading={{ id: 'custom-id' }}>Overlay title</DrawerHeaderTitle>
        </OverlayDrawer>
        <OverlayDrawer open ref={objectRef} aria-label={label} data-testid="object-ref-drawer">
          <DrawerHeaderTitle>Object ref title</DrawerHeaderTitle>
        </OverlayDrawer>
      </>
    );
    const result = render(renderDrawer());
    const drawer = getDrawer(result);

    result.rerender(renderDrawer('Explicit label'));
    expect(drawer).not.toHaveAttribute('aria-labelledby');
    result.rerender(renderDrawer());
    expect(drawer).toHaveAttribute('aria-labelledby', 'custom-id');

    expect(calls).toEqual([drawer]);
    expect(objectRef.current).toBe(getDrawer(result, 'object-ref-drawer'));

    result.unmount();
    expect(calls).toEqual([drawer, null]);
    expect(objectRef.current).toBeNull();
  });

  it('renders server markup', () => {
    // `useIsomorphicLayoutEffect` picks `useLayoutEffect` in jsdom, which React 17/18 warn about when rendering on the
    // server. A real server has no DOM and picks `useEffect`, so only that warning is not an issue of the OverlayDrawer.
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const consoleWarn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const container = document.createElement('div');

    container.innerHTML = renderToStaticMarkup(
      <OverlayDrawer open modalType="non-modal" position="end">
        <DrawerHeaderTitle heading={{ id: 'custom-id' }}>Overlay title</DrawerHeaderTitle>
      </OverlayDrawer>,
    );
    const drawer = container.querySelector('dialog');

    expect(
      consoleError.mock.calls.filter(
        ([message]) => !String(message).includes('useLayoutEffect does nothing on the server'),
      ),
    ).toEqual([]);
    expect(consoleWarn).not.toHaveBeenCalled();
    expect(drawer).toHaveAttribute('data-open');
    expect(drawer).toHaveAttribute('data-position', 'end');
    expect(drawer).toHaveAttribute('data-modal-type', 'non-modal');
    expect(drawer).toHaveTextContent('Overlay title');
    expect(container.querySelector('h2')).toHaveAttribute('id', 'custom-id');
  });
});
