import * as React from 'react';
import { createPortal } from 'react-dom';
import { renderToStaticMarkup } from 'react-dom/server';
import { render, fireEvent, waitFor, act } from '@testing-library/react';
import { renderHook } from '@testing-library/react-hooks';
import userEvent from '@testing-library/user-event';
import { Popover } from './Popover';
import { PopoverTrigger } from './PopoverTrigger/PopoverTrigger';
import { PopoverSurface } from './PopoverSurface/PopoverSurface';
import { usePopoverContext } from './popoverContext';
import { usePopover, usePopoverContextValues } from './usePopover';
import { renderPopover } from './renderPopover';
import type { PopoverProps, PopoverState } from './Popover.types';
import { createPositionManager, PositioningConfigurationProvider } from '@fluentui/react-positioning';
import { isConformant } from '../../testing/isConformant';

jest.mock('@fluentui/react-positioning', () => {
  const actual = jest.requireActual('@fluentui/react-positioning');
  return {
    ...actual,
    createPositionManager: jest.fn((options: Parameters<typeof actual.createPositionManager>[0]) =>
      actual.createPositionManager(options),
    ),
  };
});

const createPositionManagerMock = createPositionManager as jest.MockedFunction<typeof createPositionManager>;
const lastPositionManagerOptions = () => {
  const { calls } = createPositionManagerMock.mock;
  return calls[calls.length - 1][0];
};

// Renders a Popover while exposing its latest state.
let captured: PopoverState | undefined;
const CapturingPopover = (props: PopoverProps) => {
  const state = usePopover(props);
  captured = state;
  return renderPopover(state, usePopoverContextValues(state));
};

describe('Popover', () => {
  isConformant({
    Component: Popover,
    displayName: 'Popover',
    requiredProps: {
      open: true,
      children: [
        <PopoverTrigger key="trigger">
          <button>Trigger</button>
        </PopoverTrigger>,
        <PopoverSurface key="surface">Surface</PopoverSurface>,
      ],
    },
    disabledTests: [
      // Popover does not render DOM elements of its own
      'component-handles-ref',
      'component-has-root-ref',
      'component-handles-classname',
      'make-styles-overrides-win',
      'consistent-callback-args',
    ],
  });

  it('ignores the removed trapFocus prop and opens non-modally', () => {
    const showModal = jest.spyOn(HTMLDialogElement.prototype, 'showModal');
    try {
      const { getByRole } = render(
        // @ts-expect-error -- trapFocus was removed in favor of inertTrapFocus
        <Popover open trapFocus>
          <PopoverTrigger>
            <button>Trigger</button>
          </PopoverTrigger>
          <PopoverSurface>Content</PopoverSurface>
        </Popover>,
      );
      const surface = getByRole('group', { hidden: true });
      expect(surface).toHaveAttribute('popover', 'auto');
      expect(showModal).not.toHaveBeenCalled();
    } finally {
      showModal.mockRestore();
    }
  });

  describe('close lifecycle', () => {
    const Example = ({ open, inertTrapFocus = false }: { open: boolean; inertTrapFocus?: boolean }) => (
      <Popover open={open} inertTrapFocus={inertTrapFocus}>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>
          <button autoFocus>Inside</button>
        </PopoverSurface>
      </Popover>
    );

    it('calls native dialog close while the surface is connected', async () => {
      const { getByRole, getByText, rerender } = render(<Example open inertTrapFocus />);
      const surface = getByRole('dialog', { hidden: true });
      const nativeClose = HTMLDialogElement.prototype.close;
      const close = jest
        .spyOn(HTMLDialogElement.prototype, 'close')
        .mockImplementation(function (this: HTMLDialogElement) {
          expect(this.isConnected).toBe(true);
          nativeClose.call(this);
        });
      try {
        rerender(<Example open={false} inertTrapFocus />);
        expect(close).toHaveBeenCalledTimes(1);
        expect(surface.isConnected).toBe(true);
        await waitFor(() => expect(surface.isConnected).toBe(false));
        expect(getByText('Trigger')).toHaveFocus();
      } finally {
        close.mockRestore();
      }
    });

    it('preserves focus outside the shadow root during controlled close', () => {
      const { container } = render(
        <>
          <button>Outside</button>
          <div />
        </>,
      );
      const outside = container.querySelector('button')!;
      const host = container.querySelector('div')!;
      const shadowRoot = host.attachShadow({ mode: 'closed' });
      const { rerender } = render(createPortal(<Example open />, shadowRoot));
      expect(shadowRoot.activeElement).toHaveTextContent('Inside');
      outside.focus();
      rerender(createPortal(<Example open={false} />, shadowRoot));
      expect(outside).toHaveFocus();
    });

    it('keeps the surface mounted until native close completes without repeating onOpenChange', async () => {
      const onOpenChange = jest.fn();
      const ControlledExample = ({ open }: { open: boolean }) => (
        <Popover open={open} inertTrapFocus onOpenChange={onOpenChange}>
          <PopoverSurface>Surface</PopoverSurface>
        </Popover>
      );
      const { getByRole, rerender } = render(<ControlledExample open />);
      const surface = getByRole('dialog', { hidden: true });
      const close = jest
        .spyOn(HTMLDialogElement.prototype, 'close')
        .mockImplementation(function (this: HTMLDialogElement) {
          this.removeAttribute('open');
        });
      try {
        rerender(<ControlledExample open={false} />);
        expect(surface.isConnected).toBe(true);
        fireEvent(surface, new Event('cancel', { cancelable: true }));
        expect(surface.isConnected).toBe(true);
        fireEvent(surface, new Event('close'));
        await waitFor(() => expect(surface.isConnected).toBe(false));
        expect(onOpenChange).not.toHaveBeenCalled();
      } finally {
        close.mockRestore();
      }
    });

    it('ignores a queued close event after the dialog has reopened', () => {
      const { getByRole, rerender } = render(<Example open inertTrapFocus />);
      const surface = getByRole('dialog', { hidden: true });
      const close = jest
        .spyOn(HTMLDialogElement.prototype, 'close')
        .mockImplementation(function (this: HTMLDialogElement) {
          this.removeAttribute('open');
        });
      try {
        rerender(<Example open={false} inertTrapFocus />);
        rerender(<Example open inertTrapFocus />);
        fireEvent(surface, new Event('close'));
        expect(surface.isConnected).toBe(true);
        expect(surface).toHaveAttribute('open');
      } finally {
        close.mockRestore();
      }
    });

    it('stays closed when a controlled parent keeps open after native dismissal', () => {
      const onOpenChange = jest.fn();
      const { getByRole } = render(
        <Popover open inertTrapFocus onOpenChange={onOpenChange}>
          <PopoverSurface>Surface</PopoverSurface>
        </Popover>,
      );
      const surface = getByRole('dialog', { hidden: true });
      surface.removeAttribute('open');
      fireEvent(surface, new Event('close'));
      expect(surface).not.toHaveAttribute('open');
      expect(onOpenChange).toHaveBeenCalledTimes(1);
      expect(onOpenChange).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ open: false }));
    });

    ([false, true] as const).forEach(inertTrapFocus => {
      it(`follows a replaced surface after close and reopen (${inertTrapFocus ? 'modal' : 'non-modal'})`, async () => {
        const onOpenChange = jest.fn();
        const KeyedExample = ({ open, version }: { open: boolean; version: number }) => (
          <Popover open={open} inertTrapFocus={inertTrapFocus} onOpenChange={onOpenChange}>
            <PopoverSurface key={version}>Surface</PopoverSurface>
          </Popover>
        );
        const { getByText, queryByText, rerender } = render(<KeyedExample open version={0} />);
        const oldSurface = getByText('Surface');
        rerender(<KeyedExample open={false} version={1} />);
        await waitFor(() => expect(queryByText('Surface')).toBeNull());
        expect(oldSurface.isConnected).toBe(false);
        rerender(<KeyedExample open version={1} />);
        const surface = getByText('Surface');
        if (inertTrapFocus) {
          surface.removeAttribute('open');
          fireEvent(surface, new Event('close'));
        } else {
          surface.hidePopover();
          await waitFor(() => expect(onOpenChange).toHaveBeenCalledTimes(1));
        }
        expect(onOpenChange).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ open: false }));
      });

      it(`unmounts a surface that never opened (${inertTrapFocus ? 'modal' : 'non-modal'})`, async () => {
        const preventOpening = (surface: HTMLDialogElement | HTMLDivElement | null) => {
          if (surface) {
            Object.defineProperty(surface, inertTrapFocus ? 'showModal' : 'showPopover', {
              configurable: true,
              value: () => undefined,
            });
          }
        };
        const PreventedExample = ({ open }: { open: boolean }) => (
          <Popover open={open} inertTrapFocus={inertTrapFocus}>
            <PopoverSurface ref={preventOpening}>Surface</PopoverSurface>
          </Popover>
        );
        const { queryByText, rerender } = render(<PreventedExample open />);
        rerender(<PreventedExample open={false} />);
        await waitFor(() => expect(queryByText('Surface')).toBeNull());
      });
    });

    it('ignores a queued polyfill close toggle after reopening', async () => {
      const onOpenChange = jest.fn();
      const ControlledExample = ({ open }: { open: boolean }) => (
        <Popover open={open} onOpenChange={onOpenChange}>
          <PopoverSurface>Surface</PopoverSurface>
        </Popover>
      );
      const { getByText, rerender } = render(<ControlledExample open />);
      const surface = getByText('Surface');
      const toggle = jest.fn();
      surface.addEventListener('toggle', toggle);
      await waitFor(() => expect(toggle).toHaveBeenCalled());
      toggle.mockClear();
      rerender(<ControlledExample open={false} />);
      rerender(<ControlledExample open />);
      await waitFor(() => expect(toggle).toHaveBeenCalled());
      expect(surface.isConnected).toBe(true);
      expect(surface.matches(':popover-open')).toBe(true);
      expect(onOpenChange).not.toHaveBeenCalled();
    });

    const NativeCloseExample = () => (
      <>
        <button>Outside</button>
        <Popover defaultOpen inertTrapFocus>
          <PopoverTrigger>
            <button>Trigger</button>
          </PopoverTrigger>
          <PopoverSurface>
            <button autoFocus>Inside</button>
          </PopoverSurface>
        </Popover>
      </>
    );

    ([false, true] as const).forEach(withBeforeToggle => {
      it(`restores focus after native dialog close ${withBeforeToggle ? 'with' : 'without'} beforetoggle`, async () => {
        const { getByRole, getByText, queryByRole } = render(<NativeCloseExample />);
        const surface = getByRole('dialog', { hidden: true });
        expect(getByText('Inside')).toHaveFocus();
        if (withBeforeToggle) {
          fireEvent(surface, Object.assign(new Event('beforetoggle'), { newState: 'closed' }));
        }
        surface.removeAttribute('open');
        getByText('Inside').blur();
        fireEvent(surface, new Event('close'));
        await waitFor(() => expect(queryByRole('dialog', { hidden: true })).toBeNull());
        expect(getByText('Trigger')).toHaveFocus();
      });
    });

    it('preserves focus moved outside between native dialog close and the close event', () => {
      const { getByRole, getByText } = render(<NativeCloseExample />);
      const surface = getByRole('dialog', { hidden: true });
      surface.removeAttribute('open');
      getByText('Outside').focus();
      fireEvent(surface, new Event('close'));
      expect(getByText('Outside')).toHaveFocus();
    });

    it('does not restore focus when the inner control was blurred before native dialog close', () => {
      const { getByRole, getByText } = render(<NativeCloseExample />);
      getByText('Inside').blur();
      getByRole('dialog', { hidden: true }).removeAttribute('open');
      fireEvent(getByRole('dialog', { hidden: true }), new Event('close'));
      expect(getByText('Trigger')).not.toHaveFocus();
    });

    (['open', 'closed'] as const).forEach(mode => {
      ([false, true] as const).forEach(inShadowRoot => {
        it(`restores focus from a nested ${mode} shadow root ${
          inShadowRoot ? 'inside another shadow root' : 'in the document'
        }`, async () => {
          const NestedControl = () => {
            const [root, setRoot] = React.useState<ShadowRoot | null>(null);
            const attachRoot = React.useCallback((host: HTMLDivElement | null) => {
              if (host) {
                setRoot(host.attachShadow({ mode }));
              }
            }, []);
            return <div ref={attachRoot}>{root && createPortal(<button autoFocus>Nested control</button>, root)}</div>;
          };
          const NestedExample = ({ open }: { open: boolean }) => (
            <Popover open={open}>
              <PopoverTrigger>
                <button>Trigger</button>
              </PopoverTrigger>
              <PopoverSurface as="div">
                <NestedControl />
              </PopoverSurface>
            </Popover>
          );
          const { container } = render(<div />);
          const host = container.firstElementChild!;
          const outerShadowRoot = inShadowRoot ? host.attachShadow({ mode: 'open' }) : null;
          const root = outerShadowRoot ?? host;
          const { rerender } = render(createPortal(<NestedExample open />, root));
          const surface = root.querySelector('[data-popover-surface]')!;
          const nestedHost = surface.firstElementChild!;
          expect(outerShadowRoot?.activeElement ?? host.ownerDocument.activeElement).toBe(nestedHost);
          rerender(createPortal(<NestedExample open={false} />, root));
          await waitFor(() =>
            expect(outerShadowRoot?.activeElement ?? host.ownerDocument.activeElement).toBe(
              root.querySelector('button'),
            ),
          );
        });
      });
    });
  });

  it('renders trigger and surface children', () => {
    const { getByText } = render(
      <Popover defaultOpen>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Surface content</PopoverSurface>
      </Popover>,
    );

    expect(getByText('Trigger')).toBeInTheDocument();
    expect(getByText('Surface content')).toBeInTheDocument();
  });

  it('opens on trigger click (uncontrolled)', () => {
    const { getByText, queryByText } = render(
      <Popover>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Surface content</PopoverSurface>
      </Popover>,
    );

    expect(queryByText('Surface content')).not.toBeInTheDocument();

    userEvent.click(getByText('Trigger'));

    expect(getByText('Surface content')).toBeInTheDocument();
  });

  it('batches surface retention with an uncontrolled opening', () => {
    const onRender = jest.fn();
    const MeasuredPopover = () => {
      const state = usePopover({ children: <div /> });
      // Count commits: `setSurfaceShown` during render re-runs the body but doesn't commit twice.
      React.useEffect(() => {
        onRender();
      });
      return (
        <>
          <button aria-expanded={state.open} onClick={event => state.setOpen(event, true)}>
            Trigger
          </button>
          {state.shouldRenderSurface && (
            <section popover="auto" ref={state.contentRef}>
              Surface
            </section>
          )}
        </>
      );
    };
    const { getByText } = render(<MeasuredPopover />);
    onRender.mockClear();

    fireEvent.click(getByText('Trigger'));

    expect(getByText('Trigger')).toHaveAttribute('aria-expanded', 'true');
    expect(getByText('Surface').matches(':popover-open')).toBe(true);
    expect(onRender).toHaveBeenCalledTimes(1);
  });

  it('does not mount a surface when a controlled opening request is rejected', () => {
    const onOpenChange = jest.fn();
    const { getByText, queryByText } = render(
      <Popover open={false} onOpenChange={onOpenChange}>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Surface</PopoverSurface>
      </Popover>,
    );

    fireEvent.click(getByText('Trigger'));

    expect(onOpenChange).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ open: true }));
    expect(queryByText('Surface')).not.toBeInTheDocument();
  });

  it('closes on trigger click when open', async () => {
    const { getByText, queryByText } = render(
      <Popover defaultOpen>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Surface content</PopoverSurface>
      </Popover>,
    );

    expect(getByText('Surface content')).toBeInTheDocument();

    userEvent.click(getByText('Trigger'));

    await waitFor(() => expect(queryByText('Surface content')).not.toBeInTheDocument());
  });

  it('fires onOpenChange callback', () => {
    const onOpenChange = jest.fn();

    const { getByText } = render(
      <Popover onOpenChange={onOpenChange}>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Surface</PopoverSurface>
      </Popover>,
    );

    userEvent.click(getByText('Trigger'));

    expect(onOpenChange).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ open: true }));
  });

  it('supports controlled open state', () => {
    const { getByText, queryByText, rerender } = render(
      <Popover open={false}>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Surface</PopoverSurface>
      </Popover>,
    );

    expect(queryByText('Surface')).not.toBeInTheDocument();

    rerender(
      <Popover open={true}>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Surface</PopoverSurface>
      </Popover>,
    );

    expect(getByText('Surface')).toBeInTheDocument();
  });

  it('sets aria-expanded on trigger', () => {
    const { getByText } = render(
      <Popover>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Surface</PopoverSurface>
      </Popover>,
    );

    const trigger = getByText('Trigger');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    userEvent.click(trigger);

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
  });

  it('sets aria-controls on trigger only while open', () => {
    const { getByText, getByRole } = render(
      <Popover id="my-id">
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Surface</PopoverSurface>
      </Popover>,
    );

    const trigger = getByText('Trigger');
    expect(trigger).not.toHaveAttribute('aria-controls');

    userEvent.click(trigger);

    expect(trigger).toHaveAttribute('aria-controls', 'my-id');
    expect(getByRole('group', { hidden: true })).toHaveAttribute('id', 'my-id');
  });

  it('sets data-open on trigger when open', () => {
    const { getByText } = render(
      <Popover defaultOpen>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Surface</PopoverSurface>
      </Popover>,
    );

    expect(getByText('Trigger')).toHaveAttribute('data-open');
  });

  it('sets role="group" on surface', () => {
    const { getByRole } = render(
      <Popover defaultOpen>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Surface</PopoverSurface>
      </Popover>,
    );

    expect(getByRole('group', { hidden: true })).toBeInTheDocument();
  });

  it('sets data-open attribute on surface', () => {
    const { getByRole } = render(
      <Popover defaultOpen>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Surface</PopoverSurface>
      </Popover>,
    );

    expect(getByRole('group', { hidden: true })).toHaveAttribute('data-open');
  });

  it('mirrors a browser-driven `toggle` event into React state and closes the surface', async () => {
    const { getByRole, queryByText } = render(
      <Popover defaultOpen>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Surface</PopoverSurface>
      </Popover>,
    );

    const surface = getByRole('group', { hidden: true });
    surface.hidePopover();

    await waitFor(() => expect(queryByText('Surface')).not.toBeInTheDocument());
  });

  it('uses a custom id for the surface and references it from the trigger', () => {
    const { getByRole } = render(
      <Popover id="my-id" defaultOpen>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Surface</PopoverSurface>
      </Popover>,
    );

    expect(getByRole('group', { hidden: true })).toHaveAttribute('id', 'my-id');
    expect(getByRole('button')).toHaveAttribute('aria-details', 'my-id');
  });

  it('sets popover="auto" on surface by default', () => {
    const { getByRole } = render(
      <Popover defaultOpen>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Surface</PopoverSurface>
      </Popover>,
    );

    expect(getByRole('group', { hidden: true })).toHaveAttribute('popover', 'auto');
  });

  it('mounts a custom surface only while open', () => {
    const CustomSurface = () => {
      const open = usePopoverContext(context => context.open);
      return <div data-testid="custom">{open ? 'open' : 'closed'}</div>;
    };
    const Example = ({ open }: { open: boolean }) => (
      <Popover open={open}>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <CustomSurface />
      </Popover>
    );
    const { queryByTestId, rerender } = render(<Example open />);
    expect(queryByTestId('custom')).toBeInTheDocument();

    rerender(<Example open={false} />);
    expect(queryByTestId('custom')).not.toBeInTheDocument();
  });

  it('persists the mouseleave event before the hover delay so React < 17 does not pool it', () => {
    jest.useFakeTimers();
    try {
      const persist = jest.fn();
      const { getByText } = render(
        <Popover openOnHover mouseLeaveDelay={100}>
          <PopoverTrigger>
            <button
              onMouseLeave={e => {
                // Runs before the trigger's own handler, on the same synthetic event.
                const original = e.persist.bind(e);
                e.persist = () => {
                  persist();
                  original();
                };
              }}
            >
              Trigger
            </button>
          </PopoverTrigger>
          <PopoverSurface>Content</PopoverSurface>
        </Popover>,
      );

      fireEvent.mouseEnter(getByText('Trigger'));
      fireEvent.mouseLeave(getByText('Trigger'));

      // Persisting must happen synchronously, before the delayed close reads the event.
      expect(persist).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it('reports the mouseleave event type after the hover delay', () => {
    jest.useFakeTimers();
    try {
      const onOpenChange = jest.fn();
      const { getByText } = render(
        <Popover openOnHover mouseLeaveDelay={100} onOpenChange={onOpenChange}>
          <PopoverTrigger>
            <button>Trigger</button>
          </PopoverTrigger>
          <PopoverSurface>Content</PopoverSurface>
        </Popover>,
      );

      fireEvent.mouseEnter(getByText('Trigger'));
      fireEvent.mouseLeave(getByText('Trigger'));
      act(() => {
        jest.advanceTimersByTime(100);
      });

      const lastData = onOpenChange.mock.calls[onOpenChange.mock.calls.length - 1][1];
      expect(lastData.type).toBe('mouseleave');
      expect(lastData.open).toBe(false);
    } finally {
      jest.useRealTimers();
    }
  });

  it('keeps the positioning context value identity across renders', () => {
    const { result, rerender } = renderHook(
      ({ open }: { open: boolean }) => {
        const state = usePopover({ open, children: <div /> });
        return usePopoverContextValues(state).popover.positioning;
      },
      { initialProps: { open: false } },
    );
    const first = result.current;

    rerender({ open: false });
    expect(result.current).toBe(first);

    rerender({ open: true });
    expect(result.current).toBe(first);
  });

  it('wires the positioning arrow ref through context to the surface arrow', () => {
    const { getByRole } = render(
      <CapturingPopover open withArrow>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Content</PopoverSurface>
      </CapturingPopover>,
    );

    const arrow = getByRole('group', { hidden: true }).querySelector('[data-arrow]');
    expect(arrow).not.toBeNull();
    expect(captured?.arrowRef).toBe(captured?.positioning.arrowRef);
    expect(captured?.arrowRef.current).toBe(arrow);
    expect(lastPositionManagerOptions().arrow).toBe(arrow);
  });

  it('positions an openOnContext surface at the contextmenu coordinates', () => {
    const { getByText } = render(
      <Popover openOnContext>
        <PopoverTrigger disableButtonEnhancement>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Content</PopoverSurface>
      </Popover>,
    );

    fireEvent.contextMenu(getByText('Trigger'), { button: 0, clientX: 123, clientY: 45 });

    const { target } = lastPositionManagerOptions();
    expect(target).not.toBe(getByText('Trigger'));
    expect(target.getBoundingClientRect()).toEqual(
      expect.objectContaining({ left: 123, top: 45, right: 124, bottom: 46, width: 1, height: 1 }),
    );
  });

  describe('contextTarget lifecycle', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('keeps the context target during the mouseleave delay and clears it once closed', () => {
      const { result } = renderHook(() =>
        usePopover({ openOnContext: true, openOnHover: true, mouseLeaveDelay: 100, children: <div /> }),
      );

      act(() => {
        result.current.setOpen({ type: 'contextmenu', clientX: 10, clientY: 20 } as unknown as MouseEvent, true);
      });
      expect(result.current.contextTarget).toEqual({ x: 10, y: 20 });

      act(() => {
        result.current.setOpen({ type: 'mouseleave' } as unknown as MouseEvent, false);
      });
      expect(result.current.open).toBe(true);
      expect(result.current.contextTarget).toEqual({ x: 10, y: 20 });

      act(() => {
        jest.advanceTimersByTime(100);
      });
      expect(result.current.open).toBe(false);
      expect(result.current.contextTarget).toBeUndefined();
    });

    it('drops the context target when reopened by hover before the surface is gone', () => {
      const { result } = renderHook(() => usePopover({ openOnContext: true, openOnHover: true, children: <div /> }));

      act(() => {
        result.current.setOpen({ type: 'contextmenu', clientX: 10, clientY: 20 } as unknown as MouseEvent, true);
      });
      act(() => {
        result.current.setOpen({ type: 'mouseenter' } as unknown as MouseEvent, true);
      });
      expect(result.current.contextTarget).toEqual({ x: 10, y: 20 });

      act(() => {
        result.current.setOpen({ type: 'click' } as unknown as MouseEvent, false);
        result.current.setOpen({ type: 'mouseenter' } as unknown as MouseEvent, true);
      });
      expect(result.current.open).toBe(true);
      expect(result.current.contextTarget).toBeUndefined();
    });

    it('keeps the coordinates while a controlled parent accepts the opening on a later render', () => {
      const ControlledExample = () => {
        const [open, setOpen] = React.useState(false);
        return (
          <Popover
            openOnContext
            open={open}
            onOpenChange={(_e, data) => {
              setTimeout(() => setOpen(data.open), 0);
            }}
          >
            <PopoverTrigger disableButtonEnhancement>
              <button>Trigger</button>
            </PopoverTrigger>
            <PopoverSurface>Content</PopoverSurface>
          </Popover>
        );
      };
      const { getByText } = render(<ControlledExample />);

      fireEvent.contextMenu(getByText('Trigger'), { button: 0, clientX: 123, clientY: 45 });
      act(() => {
        jest.runAllTimers();
      });

      expect(getByText('Trigger')).toHaveAttribute('aria-expanded', 'true');
      expect(lastPositionManagerOptions().target.getBoundingClientRect()).toEqual(
        expect.objectContaining({ left: 123, top: 45 }),
      );
    });

    it('anchors to the trigger when a close reverses a context opening before the surface is present', () => {
      let openProgrammatically: () => void = () => undefined;
      const ControlledExample = () => {
        const [open, setOpen] = React.useState(false);
        const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
        openProgrammatically = () => setOpen(true);
        return (
          <Popover
            openOnContext
            openOnHover
            mouseLeaveDelay={100}
            open={open}
            onOpenChange={(_e, data) => {
              clearTimeout(timer.current);
              if (data.open) {
                timer.current = setTimeout(() => setOpen(true), 500);
              } else {
                setOpen(false);
              }
            }}
          >
            <PopoverTrigger disableButtonEnhancement>
              <button>Trigger</button>
            </PopoverTrigger>
            <PopoverSurface>Content</PopoverSurface>
          </Popover>
        );
      };
      const { getByText } = render(<ControlledExample />);
      const trigger = getByText('Trigger');

      fireEvent.contextMenu(trigger, { button: 0, clientX: 200, clientY: 150 });
      fireEvent.mouseLeave(trigger);
      act(() => {
        jest.advanceTimersByTime(100);
      });
      act(() => {
        jest.runAllTimers();
      });
      expect(trigger).toHaveAttribute('aria-expanded', 'false');

      act(() => {
        openProgrammatically();
      });

      expect(trigger).toHaveAttribute('aria-expanded', 'true');
      expect(lastPositionManagerOptions().target).toBe(trigger);
    });
  });

  it('keeps the context target while the surface animates out, and clears it once the exit ends', async () => {
    const { getByText, queryByText } = render(
      <CapturingPopover openOnContext>
        <PopoverTrigger disableButtonEnhancement>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Content</PopoverSurface>
      </CapturingPopover>,
    );

    fireEvent.contextMenu(getByText('Trigger'), { button: 0, clientX: 123, clientY: 45 });
    const surface = getByText('Content');
    let finish: () => void = () => undefined;
    const finished = new Promise<void>(resolve => {
      finish = resolve;
    });
    surface.getAnimations = () => [
      {
        effect: { target: surface, getComputedTiming: () => ({ endTime: 100 }) },
        playState: 'running',
        finished,
      } as unknown as Animation,
    ];

    act(() => {
      captured!.setOpen({ type: 'click' } as unknown as MouseEvent, false);
    });
    await act(
      () =>
        new Promise<void>(resolve => {
          setTimeout(resolve);
        }),
    );

    expect(surface).toBeInTheDocument();
    expect(captured!.open).toBe(false);
    expect(captured!.contextTarget).toEqual({ x: 123, y: 45 });
    expect(lastPositionManagerOptions().target.getBoundingClientRect()).toEqual(
      expect.objectContaining({ left: 123, top: 45 }),
    );

    await act(async () => finish());
    await waitFor(() => expect(queryByText('Content')).toBeNull());
    expect(captured!.contextTarget).toBeUndefined();
  });

  it('does not configure positioning for a detached surface when the context target is cleared', async () => {
    const connected: boolean[] = [];
    const { getByText, queryByText } = render(
      <PositioningConfigurationProvider
        value={({ container, options }) => {
          connected.push(container.isConnected);
          // A configuration that measures the surface's parent, as e.g. a container-relative boundary does.
          container.parentElement!.getBoundingClientRect();
          return options;
        }}
      >
        <CapturingPopover openOnContext>
          <PopoverTrigger disableButtonEnhancement>
            <button>Trigger</button>
          </PopoverTrigger>
          <PopoverSurface>Content</PopoverSurface>
        </CapturingPopover>
      </PositioningConfigurationProvider>,
    );

    fireEvent.contextMenu(getByText('Trigger'), { button: 0, clientX: 123, clientY: 45 });
    expect(connected.length).toBeGreaterThan(0);

    act(() => {
      captured!.setOpen({ type: 'click' } as unknown as MouseEvent, false);
    });
    await waitFor(() => expect(queryByText('Content')).toBeNull());

    expect(captured!.contextTarget).toBeUndefined();
    expect(connected).not.toContain(false);
  });

  describe('surface id', () => {
    it('does not reuse the id of an element wrapping PopoverSurface', () => {
      const markup = (
        <Popover open>
          <PopoverTrigger>
            <button>Trigger</button>
          </PopoverTrigger>
          <div id="wrapper">
            <PopoverSurface>Surface</PopoverSurface>
          </div>
        </Popover>
      );

      const html = renderToStaticMarkup(markup);
      expect(html.match(/id="wrapper"/g)).toHaveLength(1);
      expect(html).not.toContain('aria-controls="wrapper"');

      const { getByRole, getByText } = render(markup);
      const surfaceId = getByText('Surface').id;
      expect(surfaceId).toBeTruthy();
      expect(surfaceId).not.toBe('wrapper');
      expect(getByRole('button')).toHaveAttribute('aria-controls', surfaceId);
    });

    it('references an id set on PopoverSurface from the trigger when rendered on the server', () => {
      const html = renderToStaticMarkup(
        <Popover open>
          <PopoverTrigger>
            <button>Trigger</button>
          </PopoverTrigger>
          <PopoverSurface id="custom-ssr">Surface</PopoverSurface>
        </Popover>,
      );

      expect(html).toContain('id="custom-ssr"');
      expect(html).toContain('aria-controls="custom-ssr"');
      expect(html).toContain('aria-details="custom-ssr"');
    });

    it('keeps referencing an id set on PopoverSurface after closing and reopening', () => {
      const { getByRole } = render(
        <Popover>
          <PopoverTrigger>
            <button>Trigger</button>
          </PopoverTrigger>
          <PopoverSurface id="custom">Surface</PopoverSurface>
        </Popover>,
      );

      const trigger = getByRole('button');
      userEvent.click(trigger);
      expect(trigger).toHaveAttribute('aria-controls', 'custom');
      userEvent.click(trigger);
      userEvent.click(trigger);
      expect(trigger).toHaveAttribute('aria-controls', 'custom');
      expect(getByRole('group', { hidden: true })).toHaveAttribute('id', 'custom');
    });
  });

  describe('redundant open changes', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('does not report opening again when the pointer moves between trigger and surface', () => {
      const onOpenChange = jest.fn();
      const { getByText } = render(
        <Popover openOnHover mouseLeaveDelay={100} onOpenChange={onOpenChange}>
          <PopoverTrigger>
            <button>Trigger</button>
          </PopoverTrigger>
          <PopoverSurface>Content</PopoverSurface>
        </Popover>,
      );

      fireEvent.mouseEnter(getByText('Trigger'));
      expect(onOpenChange).toHaveBeenCalledTimes(1);

      fireEvent.mouseLeave(getByText('Trigger'));
      fireEvent.mouseEnter(getByText('Content'));
      fireEvent.mouseLeave(getByText('Content'));
      fireEvent.mouseEnter(getByText('Trigger'));
      act(() => {
        jest.advanceTimersByTime(200);
      });

      expect(onOpenChange).toHaveBeenCalledTimes(1);
      expect(getByText('Trigger')).toHaveAttribute('aria-expanded', 'true');
    });

    it('does not report closing when already closed, but still cancels a pending close', () => {
      const onOpenChange = jest.fn();
      const { result } = renderHook(() =>
        usePopover({ defaultOpen: true, mouseLeaveDelay: 100, onOpenChange, children: <div /> }),
      );

      act(() => {
        result.current.setOpen({ type: 'mouseleave' } as unknown as MouseEvent, false);
        result.current.setOpen({ type: 'click' } as unknown as MouseEvent, true);
      });
      act(() => {
        jest.advanceTimersByTime(100);
      });

      expect(result.current.open).toBe(true);
      expect(onOpenChange).not.toHaveBeenCalled();

      act(() => {
        result.current.setOpen({ type: 'click' } as unknown as MouseEvent, false);
        result.current.setOpen({ type: 'click' } as unknown as MouseEvent, false);
      });

      expect(result.current.open).toBe(false);
      expect(onOpenChange).toHaveBeenCalledTimes(1);
    });
  });

  describe('controlled open changes the parent accepts later', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    const DelayedControlledPopover = ({
      defaultOpen = false,
      onOpenChange,
    }: {
      defaultOpen?: boolean;
      onOpenChange: jest.Mock;
    }) => {
      const [open, setOpen] = React.useState(defaultOpen);
      return (
        <Popover
          openOnHover
          mouseLeaveDelay={100}
          open={open}
          onOpenChange={(e, data) => {
            onOpenChange(e, data);
            setTimeout(() => setOpen(data.open), 500);
          }}
        >
          <PopoverTrigger>
            <button>Trigger</button>
          </PopoverTrigger>
          <PopoverSurface>Content</PopoverSurface>
        </Popover>
      );
    };

    it('reports closing when the pointer leaves before the parent accepts a hover opening', () => {
      const onOpenChange = jest.fn();
      const { getByText } = render(<DelayedControlledPopover onOpenChange={onOpenChange} />);
      const trigger = getByText('Trigger');

      fireEvent.mouseEnter(trigger);
      fireEvent.mouseLeave(trigger);
      act(() => {
        jest.advanceTimersByTime(100);
      });

      expect(onOpenChange.mock.calls.map(([, data]) => data.open)).toEqual([true, false]);

      fireEvent.mouseLeave(trigger);
      act(() => {
        jest.runAllTimers();
      });

      expect(onOpenChange).toHaveBeenCalledTimes(2);
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });

    it('reports opening when the pointer returns before the parent accepts a hover close', () => {
      const onOpenChange = jest.fn();
      const { getByText } = render(<DelayedControlledPopover defaultOpen onOpenChange={onOpenChange} />);
      const trigger = getByText('Trigger');

      fireEvent.mouseLeave(trigger);
      fireEvent.mouseEnter(getByText('Content'));
      fireEvent.mouseLeave(getByText('Content'));
      act(() => {
        jest.advanceTimersByTime(100);
      });
      expect(onOpenChange.mock.calls.map(([, data]) => data.open)).toEqual([false]);

      fireEvent.mouseEnter(trigger);
      act(() => {
        jest.runAllTimers();
      });

      expect(onOpenChange.mock.calls.map(([, data]) => data.open)).toEqual([false, true]);
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
    });

    it('reports opening when the pointer returns after the parent accepts an older opening but not the newer close', () => {
      const onOpenChange = jest.fn();
      const { getByText } = render(<DelayedControlledPopover onOpenChange={onOpenChange} />);
      const trigger = getByText('Trigger');

      fireEvent.mouseEnter(trigger);
      fireEvent.mouseLeave(trigger);
      act(() => {
        jest.advanceTimersByTime(100);
      });
      expect(onOpenChange.mock.calls.map(([, data]) => data.open)).toEqual([true, false]);

      // t=500ms: the parent accepts the opening, with the close still queued.
      act(() => {
        jest.advanceTimersByTime(400);
      });
      expect(trigger).toHaveAttribute('aria-expanded', 'true');

      act(() => {
        jest.advanceTimersByTime(50);
      });
      fireEvent.mouseEnter(trigger);
      act(() => {
        jest.runAllTimers();
      });

      expect(onOpenChange.mock.calls.map(([, data]) => data.open)).toEqual([true, false, true]);
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
    });

    it('reports closing when the pointer leaves after the parent accepts older changes but not the newest opening', () => {
      const onOpenChange = jest.fn();
      const { getByText } = render(<DelayedControlledPopover onOpenChange={onOpenChange} />);
      const trigger = getByText('Trigger');

      // t=0ms
      fireEvent.mouseEnter(trigger);
      expect(onOpenChange.mock.calls.map(([, data]) => data.open)).toEqual([true]);

      // t=100ms
      fireEvent.mouseLeave(trigger);
      act(() => {
        jest.advanceTimersByTime(100);
      });
      expect(onOpenChange.mock.calls.map(([, data]) => data.open)).toEqual([true, false]);

      // t=200ms
      act(() => {
        jest.advanceTimersByTime(100);
      });
      fireEvent.mouseEnter(trigger);
      expect(onOpenChange.mock.calls.map(([, data]) => data.open)).toEqual([true, false, true]);

      // t=500ms: the parent accepts the first opening, with the close and the newer opening still queued.
      act(() => {
        jest.advanceTimersByTime(300);
      });
      expect(trigger).toHaveAttribute('aria-expanded', 'true');

      // t=520ms: the pointer leaves, closing at t=620ms.
      act(() => {
        jest.advanceTimersByTime(20);
      });
      fireEvent.mouseLeave(trigger);

      // t=600ms: the parent accepts the close.
      act(() => {
        jest.advanceTimersByTime(80);
      });
      expect(trigger).toHaveAttribute('aria-expanded', 'false');

      // t=620ms: the close still reverses the newer opening the parent hasn't accepted yet.
      act(() => {
        jest.advanceTimersByTime(20);
      });
      expect(onOpenChange.mock.calls.map(([, data]) => data.open)).toEqual([true, false, true, false]);

      act(() => {
        jest.runAllTimers();
      });

      expect(onOpenChange).toHaveBeenCalledTimes(4);
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });

    it('keeps reporting opening while the parent rejects it', () => {
      const onOpenChange = jest.fn();
      const { getByText } = render(
        <Popover open={false} onOpenChange={onOpenChange}>
          <PopoverTrigger>
            <button>Trigger</button>
          </PopoverTrigger>
          <PopoverSurface>Content</PopoverSurface>
        </Popover>,
      );

      userEvent.click(getByText('Trigger'));
      userEvent.click(getByText('Trigger'));

      expect(onOpenChange.mock.calls.map(([, data]) => data.open)).toEqual([true, true]);
      expect(getByText('Trigger')).toHaveAttribute('aria-expanded', 'false');
    });
  });

  it('accepts native events from another realm without treating them as synthetic events', () => {
    const iframe = document.createElement('iframe');
    document.body.appendChild(iframe);
    try {
      const FrameMouseEvent = (iframe.contentWindow as unknown as { MouseEvent: typeof MouseEvent }).MouseEvent;
      const nativeEvent = new FrameMouseEvent('click');
      expect(nativeEvent instanceof Event).toBe(false);

      const onOpenChange = jest.fn();
      const { result } = renderHook(() => usePopover({ onOpenChange, children: <div /> }));

      act(() => {
        result.current.setOpen(nativeEvent, true);
      });

      expect(result.current.open).toBe(true);
      expect(onOpenChange).toHaveBeenCalledWith(
        nativeEvent,
        expect.objectContaining({ event: nativeEvent, open: true }),
      );
    } finally {
      iframe.remove();
    }
  });
});
