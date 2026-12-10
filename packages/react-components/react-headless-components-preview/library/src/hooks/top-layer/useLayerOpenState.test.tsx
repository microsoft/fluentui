import * as React from 'react';
import { act, render, waitFor } from '@testing-library/react';
import { useLayerPresence } from './useLayerPresence';
import { useLayerOpenState, useLayerOpenStateWith } from './useLayerOpenState';
import { useDialogLayerOpenState } from './useDialogLayerOpenState';
import { isPopoverOpen } from './utils';
import type {
  LayerLifecycleCallbacks,
  PopoverMode,
  TopLayerMode,
  TopLayerOpenChangeData,
  UseLayerOpenStateOptions,
} from './types';

type LayerProps<Mode extends TopLayerMode> = Omit<UseLayerOpenStateOptions<Mode>, 'mode'> & { mode?: Mode };

const Layer = ({
  mode = 'auto',
  lifecycle,
  ...options
}: LayerProps<PopoverMode> & { lifecycle?: LayerLifecycleCallbacks }) => {
  const ref = React.useRef<HTMLDivElement>(null);
  useLayerOpenStateWith(ref, { mode, ...options }, undefined, lifecycle);
  return <div ref={ref} popover={mode} data-testid="layer" />;
};

const DialogLayer = ({ mode = 'modal', ...options }: LayerProps<TopLayerMode>) => {
  const ref = React.useRef<HTMLDialogElement>(null);
  useDialogLayerOpenState(ref, { mode, ...options });
  return <dialog ref={ref} popover={mode === 'modal' ? undefined : mode} data-testid="layer" />;
};

describe('useLayerOpenState and useDialogLayerOpenState', () => {
  it('shows and hides a controlled popover', () => {
    const { getByTestId, rerender } = render(<Layer open mode="manual" />);
    expect(isPopoverOpen(getByTestId('layer'))).toBe(true);

    rerender(<Layer open={false} mode="manual" />);
    expect(isPopoverOpen(getByTestId('layer'))).toBe(false);
  });

  it('opens a <dialog> modally for mode="modal"', () => {
    const { getByTestId } = render(<DialogLayer open />);
    expect((getByTestId('layer') as HTMLDialogElement).open).toBe(true);
  });

  it('reports a light dismiss', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation();
    const onOpenChange = jest.fn();
    const { getByTestId } = render(<Layer open onOpenChange={onOpenChange} />);

    act(() => getByTestId('layer').hidePopover());

    await waitFor(() =>
      expect(onOpenChange).toHaveBeenCalledWith(false, expect.objectContaining({ type: 'light-dismiss' })),
    );
    warn.mockRestore();
  });

  it('does not report changes made through open', () => {
    const onOpenChange = jest.fn();
    const { rerender } = render(<Layer open onOpenChange={onOpenChange} />);
    rerender(<Layer open={false} onOpenChange={onOpenChange} />);

    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('reports a native open, and hides it again when open stays false', async () => {
    const onOpenChange = jest.fn();
    const { getByTestId } = render(<Layer open={false} onOpenChange={onOpenChange} />);

    act(() => getByTestId('layer').showPopover());

    await waitFor(() =>
      expect(onOpenChange).toHaveBeenCalledWith(true, expect.objectContaining({ type: 'native-open' })),
    );
    await waitFor(() => expect(isPopoverOpen(getByTestId('layer'))).toBe(false));
  });

  it('reports a dialog close as native-close, and as escape after a cancel', async () => {
    // Controlled `open` stays true after the close until the rerender below.
    const warn = jest.spyOn(console, 'warn').mockImplementation();
    const onOpenChange = jest.fn();
    const { getByTestId, rerender } = render(<DialogLayer open onOpenChange={onOpenChange} />);
    const dialog = getByTestId('layer') as HTMLDialogElement;

    act(() => dialog.close());
    await waitFor(() =>
      expect(onOpenChange).toHaveBeenLastCalledWith(false, expect.objectContaining({ type: 'native-close' })),
    );

    rerender(<DialogLayer open={false} onOpenChange={onOpenChange} />);
    rerender(<DialogLayer open onOpenChange={onOpenChange} />);
    act(() => {
      dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
      dialog.close();
    });
    await waitFor(() =>
      expect(onOpenChange).toHaveBeenLastCalledWith(false, expect.objectContaining({ type: 'escape' })),
    );
    warn.mockRestore();
  });

  it('switches mode while open without reporting a close', async () => {
    const onOpenChange = jest.fn();
    const { getByTestId, rerender } = render(<Layer open mode="manual" onOpenChange={onOpenChange} />);
    rerender(<Layer open mode="auto" onOpenChange={onOpenChange} />);

    await waitFor(() => expect(isPopoverOpen(getByTestId('layer'))).toBe(true));
    expect(getByTestId('layer').getAttribute('popover')).toBe('auto');
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('applies a switch from modal to a popover mode on the next open, and warns', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation();
    const onOpenChange = jest.fn();
    const { getByTestId, rerender } = render(<DialogLayer open mode="modal" onOpenChange={onOpenChange} />);
    const layer = getByTestId('layer') as HTMLDialogElement;
    expect(layer.open).toBe(true);

    rerender(<DialogLayer open mode="manual" onOpenChange={onOpenChange} />);

    expect(layer.open).toBe(true);
    expect(isPopoverOpen(layer)).toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('applies on the next open'));
    expect(onOpenChange).not.toHaveBeenCalled();

    rerender(<DialogLayer open={false} mode="manual" onOpenChange={onOpenChange} />);
    rerender(<DialogLayer open mode="manual" onOpenChange={onOpenChange} />);
    expect(layer.open).toBe(false);
    expect(isPopoverOpen(layer)).toBe(true);
    warn.mockRestore();
  });

  it('calls the lifecycle callbacks in order, once per open and close', async () => {
    const calls: string[] = [];
    const onShow = () => calls.push('show');
    const lifecycle: LayerLifecycleCallbacks = {
      onBeforeShow: () => calls.push('beforeShow'),
      onBeforeHide: () => calls.push('beforeHide'),
      onHide: () => calls.push('hide'),
    };
    const { getByTestId, rerender } = render(<Layer open onShow={onShow} lifecycle={lifecycle} />);
    rerender(<Layer open={false} onShow={onShow} lifecycle={lifecycle} />);
    expect(calls).toEqual(['beforeShow', 'show', 'beforeHide', 'hide']);

    calls.length = 0;
    rerender(<Layer open onShow={onShow} lifecycle={lifecycle} onOpenChange={() => undefined} />);
    act(() => getByTestId('layer').hidePopover());
    await waitFor(() => expect(calls).toEqual(['beforeShow', 'show', 'beforeHide', 'hide']));
  });

  it('closes a popover whose hidePopover() throws without throwing', () => {
    const { getByTestId, rerender } = render(<Layer open mode="manual" />);
    const layer = getByTestId('layer');
    Object.defineProperty(layer, 'hidePopover', {
      configurable: true,
      value: () => {
        throw new DOMException('Invalid state', 'InvalidStateError');
      },
    });

    expect(() => rerender(<Layer open={false} mode="manual" />)).not.toThrow();
  });

  it('calls the hide callbacks once when an open layer unmounts', async () => {
    const calls: string[] = [];
    const lifecycle: LayerLifecycleCallbacks = {
      onBeforeShow: () => calls.push('beforeShow'),
      onBeforeHide: () => calls.push('beforeHide'),
      prepareBeforeHide: element => {
        calls.push(`prepareBeforeHide:${element.isConnected}`);
        return () => calls.push('preparedBeforeHide');
      },
      onHide: element => calls.push(`hide:${element.isConnected}`),
    };
    const { unmount } = render(<Layer open mode="manual" lifecycle={lifecycle} />);

    unmount();
    // Prepared before the element is removed, so it can tell where focus was; applied once the unmount is confirmed
    expect(calls).toEqual(['beforeShow', 'prepareBeforeHide:true']);
    await act(async () => undefined);
    expect(calls).toEqual(['beforeShow', 'prepareBeforeHide:true', 'preparedBeforeHide', 'hide:false']);
  });

  it('does not call the hide callbacks for a closed layer that unmounts, nor for a StrictMode remount', async () => {
    const lifecycle = { onBeforeShow: jest.fn(), onBeforeHide: jest.fn(), onHide: jest.fn() };
    const { unmount } = render(<Layer open={false} mode="manual" lifecycle={lifecycle} />);
    unmount();
    await act(async () => undefined);
    expect(lifecycle.onHide).not.toHaveBeenCalled();

    const view = render(
      <React.StrictMode>
        <Layer open mode="manual" lifecycle={lifecycle} />
      </React.StrictMode>,
    );
    await act(async () => undefined);
    expect(lifecycle.onBeforeHide).not.toHaveBeenCalled();
    expect(lifecycle.onHide).not.toHaveBeenCalled();
    expect(isPopoverOpen(view.getByTestId('layer'))).toBe(true);

    // A close after the remount still calls both hide callbacks
    view.rerender(
      <React.StrictMode>
        <Layer open={false} mode="manual" lifecycle={lifecycle} />
      </React.StrictMode>,
    );
    expect(lifecycle.onBeforeHide).toHaveBeenCalledTimes(1);
    expect(lifecycle.onHide).toHaveBeenCalledTimes(1);
  });

  it('calls onShow once per show', () => {
    const onShow = jest.fn();
    const { rerender } = render(<Layer open onShow={onShow} />);
    rerender(<Layer open onShow={onShow} />);
    expect(onShow).toHaveBeenCalledTimes(1);

    rerender(<Layer open={false} onShow={onShow} />);
    rerender(<Layer open onShow={onShow} />);
    expect(onShow).toHaveBeenCalledTimes(2);
  });

  describe('with useLayerPresence', () => {
    type TestLayerProps = {
      open?: boolean;
      mode?: TopLayerMode;
      unmountOnClose?: boolean;
      children?: React.ReactNode;
      onShow?: (element: HTMLElement) => void;
      onClose?: (data: TopLayerOpenChangeData) => void;
      onOpen?: (event: Event) => void;
    };

    const TestLayer = ({
      open = false,
      mode = 'auto',
      unmountOnClose,
      children,
      onShow,
      onClose,
      onOpen,
    }: TestLayerProps) => {
      const ref = React.useRef<HTMLDivElement & HTMLDialogElement>(null);
      const onOpenChange =
        onClose || onOpen
          ? (nextOpen: boolean, data: TopLayerOpenChangeData) => (nextOpen ? onOpen?.(data.event) : onClose?.(data))
          : undefined;
      useDialogLayerOpenState(ref, { open, mode, onOpenChange, onShow });
      const { shouldRender } = useLayerPresence(ref, { open, unmountOnClose });

      if (!shouldRender) {
        return null;
      }

      const Element = mode === 'modal' ? 'dialog' : 'div';
      return (
        <Element ref={ref} popover={mode === 'modal' ? undefined : mode} data-testid="layer">
          {children}
        </Element>
      );
    };

    const flush = () =>
      act(
        () =>
          new Promise<void>(resolve => {
            setTimeout(resolve, 0);
          }),
      );

    it.each(['auto', 'manual'] as const)('shows a popover="%s" element when open', mode => {
      const { getByTestId } = render(<TestLayer open mode={mode} />);
      const layer = getByTestId('layer');

      expect(layer).toHaveAttribute('popover', mode);
      expect(isPopoverOpen(layer)).toBe(true);
    });

    it('keeps popover="hint" as rendered', () => {
      const { getByTestId } = render(<TestLayer open mode="hint" />);
      expect(getByTestId('layer')).toHaveAttribute('popover', 'hint');
    });

    it('opens a dialog modally without a popover attribute', () => {
      const { getByTestId } = render(<TestLayer open mode="modal" />);
      const layer = getByTestId('layer') as HTMLDialogElement;

      expect(layer).not.toHaveAttribute('popover');
      expect(layer.open).toBe(true);
    });

    it('reports a native popover dismissal with the toggle event', async () => {
      const onClose = jest.fn();
      const { getByTestId } = render(<TestLayer open onClose={onClose} />);

      act(() => {
        getByTestId('layer').hidePopover();
      });

      await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
      expect(onClose.mock.calls[0][0].type).toBe('light-dismiss');
      expect(onClose.mock.calls[0][0].event.type).toBe('toggle');
    });

    it('reports a native open with the toggle event', async () => {
      const onOpen = jest.fn();
      const { getByTestId } = render(<TestLayer open={false} unmountOnClose={false} mode="manual" onOpen={onOpen} />);

      act(() => {
        getByTestId('layer').showPopover();
      });

      await waitFor(() => expect(onOpen).toHaveBeenCalledTimes(1));
      expect(onOpen.mock.calls[0][0].type).toBe('toggle');
    });

    it('warns once about a native open without onOpenChange', async () => {
      const consoleWarn = jest.spyOn(console, 'warn').mockImplementation();
      const { getByTestId } = render(<TestLayer open={false} unmountOnClose={false} mode="manual" />);
      const layer = getByTestId('layer');

      act(() => layer.showPopover());
      await waitFor(() => expect(consoleWarn).toHaveBeenCalledTimes(1));
      act(() => layer.hidePopover());
      act(() => layer.showPopover());
      await flush();

      expect(consoleWarn).toHaveBeenCalledTimes(1);
      expect(consoleWarn.mock.calls[0][0]).toContain('Pass `onOpenChange`');
      consoleWarn.mockRestore();
    });

    it('reports native closes for an element mounted only while open', async () => {
      const onClose = jest.fn();
      const MountedWhileOpen = ({ open }: { open: boolean }) => {
        const ref = React.useRef<HTMLDivElement>(null);
        useLayerOpenState(ref, { open, mode: 'auto', onOpenChange: (_, data) => onClose(data) });
        return open ? <div ref={ref} popover="auto" data-testid="layer" /> : null;
      };
      const { getByTestId, rerender } = render(<MountedWhileOpen open={false} />);
      rerender(<MountedWhileOpen open />);

      act(() => {
        getByTestId('layer').hidePopover();
      });

      await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
      expect(onClose.mock.calls[0][0].type).toBe('light-dismiss');
    });

    it('does not report closes it caused itself', async () => {
      const onClose = jest.fn();
      const { rerender } = render(<TestLayer open onClose={onClose} />);
      rerender(<TestLayer open={false} unmountOnClose={false} onClose={onClose} />);

      await flush();
      expect(onClose).not.toHaveBeenCalled();
    });

    it('lets the browser close a modal on Escape and reports it on close', () => {
      const onClose = jest.fn();
      const { getByTestId } = render(<TestLayer open mode="modal" onClose={onClose} />);
      const layer = getByTestId('layer');
      const cancelEvent = new Event('cancel', { cancelable: true });
      const closeEvent = new Event('close');

      act(() => {
        layer.dispatchEvent(cancelEvent);
      });
      expect(cancelEvent.defaultPrevented).toBe(false);
      expect(onClose).not.toHaveBeenCalled();

      act(() => {
        layer.removeAttribute('open');
        layer.dispatchEvent(closeEvent);
      });
      expect(onClose).toHaveBeenCalledWith({ type: 'escape', event: closeEvent });
    });

    it('ignores cancel events from nested dialogs', () => {
      const onClose = jest.fn();
      const { getByTestId } = render(
        <TestLayer open mode="modal" onClose={onClose}>
          <span data-testid="child" />
        </TestLayer>,
      );
      const cancelEvent = new Event('cancel', { cancelable: true, bubbles: true });

      act(() => {
        getByTestId('child').dispatchEvent(cancelEvent);
      });

      expect(cancelEvent.defaultPrevented).toBe(false);
      expect(onClose).not.toHaveBeenCalled();
    });

    it('reports a native modal close as native-close', () => {
      const onClose = jest.fn();
      const { getByTestId } = render(<TestLayer open mode="modal" onClose={onClose} />);
      const closeEvent = new Event('close');

      act(() => {
        getByTestId('layer').removeAttribute('open');
        getByTestId('layer').dispatchEvent(closeEvent);
      });

      expect(onClose).toHaveBeenCalledWith({ type: 'native-close', event: closeEvent });
    });

    it('reports a later native close as native-close when another listener prevented the cancel', () => {
      const onClose = jest.fn();
      const { getByTestId } = render(<TestLayer open mode="modal" onClose={onClose} />);
      const layer = getByTestId('layer') as HTMLDialogElement;
      layer.addEventListener('cancel', event => event.preventDefault());

      act(() => {
        layer.dispatchEvent(new Event('cancel', { cancelable: true }));
      });
      act(() => {
        layer.close();
        layer.dispatchEvent(new Event('close'));
      });

      expect(onClose).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'native-close' }));
    });

    it('shows an element that replaces the open one, and calls onShow for it', () => {
      const onShow = jest.fn();
      const Example = ({ version }: { version: number }) => {
        const ref = React.useRef<HTMLDivElement>(null);
        useLayerOpenState(ref, { open: true, mode: 'manual', onShow });
        return <div key={version} ref={ref} popover="manual" data-testid="layer" />;
      };
      const { getByTestId, rerender } = render(<Example version={1} />);
      rerender(<Example version={2} />);

      expect(isPopoverOpen(getByTestId('layer'))).toBe(true);
      expect(onShow).toHaveBeenCalledTimes(2);
      expect(onShow).toHaveBeenLastCalledWith(getByTestId('layer'));
    });

    it('shows an element that mounts after open became true, and calls onShow for it', () => {
      const onShow = jest.fn();
      const Example = ({ ready }: { ready: boolean }) => {
        const ref = React.useRef<HTMLDivElement>(null);
        useLayerOpenState(ref, { open: true, mode: 'manual', onShow });
        return ready ? <div ref={ref} popover="manual" data-testid="layer" /> : null;
      };
      const { getByTestId, rerender } = render(<Example ready={false} />);
      rerender(<Example ready />);

      expect(isPopoverOpen(getByTestId('layer'))).toBe(true);
      expect(onShow).toHaveBeenCalledTimes(1);
    });

    it('stays closed and warns when the consumer keeps open after a browser close', async () => {
      const consoleWarn = jest.spyOn(console, 'warn').mockImplementation();
      const onClose = jest.fn();
      const { getByTestId } = render(<TestLayer open onClose={onClose} />);
      const layer = getByTestId('layer');

      act(() => {
        layer.hidePopover();
      });

      await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
      expect(isPopoverOpen(layer)).toBe(false);
      await waitFor(() => expect(consoleWarn).toHaveBeenCalledWith(expect.stringContaining('`open` stayed true')));
      consoleWarn.mockRestore();
    });

    it('does not warn when the consumer closes after a browser close', async () => {
      const consoleWarn = jest.spyOn(console, 'warn').mockImplementation();
      const Example = () => {
        const [open, setOpen] = React.useState(true);
        return <TestLayer open={open} onClose={() => setOpen(false)} />;
      };
      const { getByTestId } = render(<Example />);

      act(() => {
        getByTestId('layer').hidePopover();
      });
      await flush();

      expect(consoleWarn).not.toHaveBeenCalled();
      consoleWarn.mockRestore();
    });

    it('does not keep re-showing two auto layers that both stay open', async () => {
      jest.spyOn(console, 'warn').mockImplementation();
      const onCloseA = jest.fn();
      const onCloseB = jest.fn();
      render(
        <>
          <TestLayer open onClose={onCloseA} />
          <TestLayer open onClose={onCloseB} />
        </>,
      );

      await act(
        () =>
          new Promise<void>(resolve => {
            setTimeout(resolve, 200);
          }),
      );

      expect(onCloseA.mock.calls.length + onCloseB.mock.calls.length).toBeLessThanOrEqual(1);
      jest.restoreAllMocks();
    });

    it.each([
      { accepted: true, expected: true },
      { accepted: false, expected: false },
    ])('syncs a native modal open (accepted: $accepted)', async ({ accepted, expected }) => {
      const onOpen = jest.fn();
      const Example = () => {
        const [open, setOpen] = React.useState(false);
        return (
          <TestLayer
            open={open}
            mode="modal"
            unmountOnClose={false}
            onOpen={event => {
              onOpen(event);
              if (accepted) {
                setOpen(true);
              }
            }}
          />
        );
      };
      const { getByTestId } = render(<Example />);
      const layer = getByTestId('layer') as HTMLDialogElement;

      // `showModal()` or a `commandfor` invoker; Chromium fires `toggle` on the dialog.
      act(() => {
        layer.setAttribute('open', '');
        layer.dispatchEvent(Object.assign(new Event('toggle'), { newState: 'open', oldState: 'closed' }));
      });

      await waitFor(() => expect(onOpen).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(layer.open).toBe(expected));
    });
  });
});
