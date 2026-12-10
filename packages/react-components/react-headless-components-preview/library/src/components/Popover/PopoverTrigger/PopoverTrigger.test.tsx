import * as React from 'react';
import { createPortal } from 'react-dom';
import { act, render, fireEvent, waitFor } from '@testing-library/react';
import { Popover } from '../Popover';
import { PopoverTrigger } from './PopoverTrigger';
import { PopoverSurface } from '../PopoverSurface/PopoverSurface';
import { Tooltip } from '../../Tooltip/Tooltip';

// jsdom has no `PointerEvent`, so `fireEvent.pointerDown` drops `button`.
const firePointer =
  (type: string) =>
  (
    target: Element | Document,
    { pointerType, pointerId, ...init }: MouseEventInit & { pointerType?: string; pointerId?: number } = {},
  ) => {
    const event = new MouseEvent(type, { bubbles: true, cancelable: true, ...init });
    if (pointerType) {
      Object.defineProperty(event, 'pointerType', { value: pointerType });
    }
    if (pointerId !== undefined) {
      Object.defineProperty(event, 'pointerId', { value: pointerId });
    }
    return fireEvent(target, event);
  };
const firePointerDown = firePointer('pointerdown');
const firePointerUp = firePointer('pointerup');
const firePointerCancel = firePointer('pointercancel');

describe('PopoverTrigger', () => {
  it('renders the child element', () => {
    const { getByText } = render(
      <Popover>
        <PopoverTrigger>
          <button>Click me</button>
        </PopoverTrigger>
        <PopoverSurface>Content</PopoverSurface>
      </Popover>,
    );

    expect(getByText('Click me')).toBeInTheDocument();
  });

  it('applies aria-expanded attribute', () => {
    const { getByText } = render(
      <Popover>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Content</PopoverSurface>
      </Popover>,
    );

    expect(getByText('Trigger')).toHaveAttribute('aria-expanded', 'false');
  });

  it('omits aria-haspopup for a non-modal surface', () => {
    const { getByText } = render(
      <Popover>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Content</PopoverSurface>
      </Popover>,
    );

    expect(getByText('Trigger')).not.toHaveAttribute('aria-haspopup');
  });

  it('applies aria-haspopup="dialog" when inert focus trapping is enabled', () => {
    const { getByText } = render(
      <Popover inertTrapFocus>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Content</PopoverSurface>
      </Popover>,
    );

    expect(getByText('Trigger')).toHaveAttribute('aria-haspopup', 'dialog');
  });

  it.each([false, true])('preserves a consumer popup role when inertTrapFocus is %s', inertTrapFocus => {
    const { getByText } = render(
      <Popover inertTrapFocus={inertTrapFocus}>
        <PopoverTrigger>
          <button aria-haspopup="menu">Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Content</PopoverSurface>
      </Popover>,
    );

    expect(getByText('Trigger')).toHaveAttribute('aria-haspopup', 'menu');
  });

  it('preserves an explicit false aria-haspopup on a modal trigger', () => {
    const { getByText } = render(
      <Popover inertTrapFocus>
        <PopoverTrigger>
          <button aria-haspopup={false}>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Content</PopoverSurface>
      </Popover>,
    );

    expect(getByText('Trigger')).toHaveAttribute('aria-haspopup', 'false');
  });

  it('applies data-open when popover is open', () => {
    const { getByText } = render(
      <Popover defaultOpen>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Content</PopoverSurface>
      </Popover>,
    );

    expect(getByText('Trigger')).toHaveAttribute('data-open');
  });

  it('does not have data-open when popover is closed', () => {
    const { getByText } = render(
      <Popover>
        <PopoverTrigger>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>Content</PopoverSurface>
      </Popover>,
    );

    expect(getByText('Trigger')).not.toHaveAttribute('data-open');
  });

  describe('openOnContext', () => {
    const renderContext = (onOpenChange: jest.Mock) =>
      render(
        <Popover openOnContext onOpenChange={onOpenChange}>
          <PopoverTrigger disableButtonEnhancement>
            <button>Trigger</button>
          </PopoverTrigger>
          <PopoverSurface>Content</PopoverSurface>
        </Popover>,
      );

    it('opens immediately from a keyboard contextmenu', () => {
      const onOpenChange = jest.fn();
      const { getByText } = renderContext(onOpenChange);

      fireEvent.contextMenu(getByText('Trigger'), { button: 0 });

      expect(onOpenChange).toHaveBeenCalledTimes(1);
      expect(onOpenChange).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ open: true }));
    });

    it('waits for pointerup after a right-click contextmenu', () => {
      const onOpenChange = jest.fn();
      const { getByText } = renderContext(onOpenChange);

      firePointerDown(getByText('Trigger'), { button: 2 });
      fireEvent.contextMenu(getByText('Trigger'), { button: 2 });
      expect(onOpenChange).not.toHaveBeenCalled();

      firePointerUp(document, { button: 2 });
      expect(onOpenChange).toHaveBeenCalledTimes(1);
      expect(onOpenChange).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ open: true }));
    });

    it('waits for pointerup when the contextmenu reports the secondary button as pressed', () => {
      const onOpenChange = jest.fn();
      const { getByText } = renderContext(onOpenChange);

      fireEvent.contextMenu(getByText('Trigger'), { button: 2, buttons: 2 });
      expect(onOpenChange).not.toHaveBeenCalled();

      firePointerUp(document, { button: 2 });
      expect(onOpenChange).toHaveBeenCalledTimes(1);
    });

    it('opens immediately when contextmenu fires after the right button is released (Windows)', () => {
      const onOpenChange = jest.fn();
      const { getByText } = renderContext(onOpenChange);
      const trigger = getByText('Trigger');

      firePointerDown(trigger, { button: 2 });
      firePointerUp(trigger, { button: 2 });
      fireEvent.contextMenu(trigger, { button: 2 });

      expect(onOpenChange).toHaveBeenCalledTimes(1);
      expect(onOpenChange).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ open: true }));

      // The next unrelated click must not be what opens it.
      firePointerUp(document, { button: 0 });
      expect(onOpenChange).toHaveBeenCalledTimes(1);
    });

    it('opens immediately when the right button press was cancelled', () => {
      const onOpenChange = jest.fn();
      const { getByText } = renderContext(onOpenChange);
      const trigger = getByText('Trigger');

      firePointerDown(trigger, { button: 2 });
      firePointerCancel(document);
      fireEvent.contextMenu(trigger, { button: 2 });

      expect(onOpenChange).toHaveBeenCalledTimes(1);
    });

    it('keeps at most one pending pointerup listener', () => {
      const onOpenChange = jest.fn();
      const { getByText } = renderContext(onOpenChange);

      firePointerDown(getByText('Trigger'), { button: 2 });
      fireEvent.contextMenu(getByText('Trigger'), { button: 2 });
      fireEvent.contextMenu(getByText('Trigger'), { button: 2 });
      firePointerUp(document, { button: 2 });

      expect(onOpenChange).toHaveBeenCalledTimes(1);
    });

    it('drops the pending pointerup listener on unmount', () => {
      const onOpenChange = jest.fn();
      const { getByText, unmount } = renderContext(onOpenChange);

      firePointerDown(getByText('Trigger'), { button: 2 });
      fireEvent.contextMenu(getByText('Trigger'), { button: 2 });
      unmount();
      firePointerUp(document, { button: 2 });

      expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('drops the pending opening when the right button press is cancelled', () => {
      const onOpenChange = jest.fn();
      const { getByText } = renderContext(onOpenChange);
      const trigger = getByText('Trigger');

      firePointerDown(trigger, { button: 2 });
      fireEvent.contextMenu(trigger, { button: 2 });
      firePointerCancel(document);
      firePointerUp(document, { button: 0 });
      firePointerUp(document, { button: 2 });

      expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('drops the pending opening when the window loses focus', () => {
      const onOpenChange = jest.fn();
      const { getByText } = renderContext(onOpenChange);
      const trigger = getByText('Trigger');

      firePointerDown(trigger, { button: 2 });
      fireEvent.contextMenu(trigger, { button: 2 });
      fireEvent.blur(window);
      firePointerUp(document, { button: 2 });

      expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('does not open on a primary button release from another pointer', () => {
      const onOpenChange = jest.fn();
      const { getByText } = renderContext(onOpenChange);
      const trigger = getByText('Trigger');

      firePointerDown(trigger, { button: 2, pointerId: 1 });
      fireEvent.contextMenu(trigger, { button: 2 });
      firePointerUp(document, { button: 0, pointerId: 2 });
      expect(onOpenChange).not.toHaveBeenCalled();

      firePointerUp(document, { button: 2, pointerId: 1 });
      expect(onOpenChange).toHaveBeenCalledTimes(1);
    });

    it('drops the pending opening when the right-click ends with a chorded primary button release', () => {
      const onOpenChange = jest.fn();
      const { getByText } = renderContext(onOpenChange);
      const trigger = getByText('Trigger');

      firePointerDown(trigger, { button: 2, pointerId: 1 });
      fireEvent.contextMenu(trigger, { button: 2 });
      firePointerUp(document, { button: 0, pointerId: 1 });
      expect(onOpenChange).not.toHaveBeenCalled();

      // A later, unrelated secondary release must not open it at the stale coordinates.
      firePointerUp(document, { button: 2, pointerId: 1 });
      expect(onOpenChange).not.toHaveBeenCalled();
    });
  });

  describe('click toggling', () => {
    it('closes without reopening when a light-dismiss closes the surface during the press', async () => {
      const onOpenChange = jest.fn();
      const { getByText } = render(
        <Popover defaultOpen onOpenChange={onOpenChange}>
          <PopoverTrigger>
            <button>Trigger</button>
          </PopoverTrigger>
          <PopoverSurface>Content</PopoverSurface>
        </Popover>,
      );
      const trigger = getByText('Trigger');

      firePointerDown(trigger, { button: 0 });
      // Native popover="auto" light-dismiss closes the surface before `click`.
      act(() => {
        getByText('Content').hidePopover();
      });
      await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'));
      expect(onOpenChange).toHaveBeenCalledTimes(1);

      fireEvent.click(trigger);

      expect(trigger).toHaveAttribute('aria-expanded', 'false');
      expect(onOpenChange).not.toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ open: true }));
    });

    it('closes an open surface when its trigger is clicked', () => {
      const onOpenChange = jest.fn();
      const { getByText } = render(
        <Popover defaultOpen onOpenChange={onOpenChange}>
          <PopoverTrigger>
            <button>Trigger</button>
          </PopoverTrigger>
          <PopoverSurface>Content</PopoverSurface>
        </Popover>,
      );
      const trigger = getByText('Trigger');

      firePointerDown(trigger, { button: 0 });
      fireEvent.mouseDown(trigger, { button: 0 });
      fireEvent.click(trigger);

      expect(trigger).toHaveAttribute('aria-expanded', 'false');
      expect(onOpenChange).toHaveBeenCalledTimes(1);
      expect(onOpenChange).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ open: false }));
    });

    it.each([
      [
        'released outside the trigger',
        (trigger: HTMLElement) => {
          firePointerDown(trigger, { button: 0 });
          firePointerUp(document.body, { button: 0 });
        },
      ],
      [
        'cancelled',
        (trigger: HTMLElement) => {
          firePointerDown(trigger, { button: 0 });
          firePointerCancel(document);
        },
      ],
      ['made with the secondary button', (trigger: HTMLElement) => firePointerDown(trigger, { button: 2 })],
    ])('forgets a press %s, so a later click without a press toggles from the current state', (_, press) => {
      const onOpenChange = jest.fn();
      const Example = ({ open }: { open: boolean }) => (
        <Popover open={open} onOpenChange={onOpenChange}>
          <PopoverTrigger>
            <button>Trigger</button>
          </PopoverTrigger>
          <PopoverSurface>Content</PopoverSurface>
        </Popover>
      );
      const { getByText, rerender } = render(<Example open={false} />);
      const trigger = getByText('Trigger');

      press(trigger);
      rerender(<Example open />);
      act(() => {
        trigger.click();
      });

      expect(onOpenChange).toHaveBeenCalledTimes(1);
      expect(onOpenChange).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ open: false }));
    });

    it.each(['mouse', 'touch', 'pen'])('forgets a %s press released on the trigger without a click', pointerType => {
      jest.useFakeTimers();
      try {
        const onOpenChange = jest.fn();
        const Example = ({ open }: { open: boolean }) => (
          <Popover open={open} onOpenChange={onOpenChange}>
            <PopoverTrigger>
              <button>Trigger</button>
            </PopoverTrigger>
            <PopoverSurface>Content</PopoverSurface>
          </Popover>
        );
        const { getByText, rerender } = render(<Example open={false} />);
        const trigger = getByText('Trigger');

        firePointerDown(trigger, { button: 0, pointerType });
        firePointerUp(trigger, { button: 0, pointerType });
        act(() => {
          jest.runAllTimers();
        });
        rerender(<Example open />);
        act(() => {
          trigger.click();
        });

        expect(onOpenChange).toHaveBeenCalledTimes(1);
        expect(onOpenChange).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ open: false }));
      } finally {
        jest.useRealTimers();
      }
    });

    it('still toggles from the pressed state when a touch release dispatches its click in a later task', () => {
      jest.useFakeTimers();
      try {
        const onOpenChange = jest.fn();
        const { getByText } = render(
          <Popover defaultOpen onOpenChange={onOpenChange}>
            <PopoverTrigger>
              <button>Trigger</button>
            </PopoverTrigger>
            <PopoverSurface>Content</PopoverSurface>
          </Popover>,
        );
        const trigger = getByText('Trigger');

        firePointerDown(trigger, { button: 0, pointerType: 'touch' });
        act(() => {
          getByText('Content').hidePopover();
        });
        firePointerUp(trigger, { button: 0, pointerType: 'touch' });
        act(() => {
          jest.advanceTimersByTime(50);
        });
        fireEvent.click(trigger);

        expect(trigger).toHaveAttribute('aria-expanded', 'false');
        expect(onOpenChange).not.toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ open: true }));
      } finally {
        jest.useRealTimers();
      }
    });

    it('recognizes a release on a trigger inside a shadow root', async () => {
      const host = document.createElement('div');
      document.body.appendChild(host);
      const shadowRoot = host.attachShadow({ mode: 'open' });
      const onOpenChange = jest.fn();
      try {
        const { unmount } = render(
          createPortal(
            <Popover defaultOpen onOpenChange={onOpenChange}>
              <PopoverTrigger>
                <button>Trigger</button>
              </PopoverTrigger>
              <PopoverSurface>Content</PopoverSurface>
            </Popover>,
            shadowRoot,
          ),
        );
        const trigger = shadowRoot.querySelector('button')!;

        firePointerDown(trigger, { button: 0, composed: true });
        act(() => {
          shadowRoot.querySelector<HTMLElement>('[popover]')!.hidePopover();
        });
        await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'));
        firePointerUp(trigger, { button: 0, composed: true });
        fireEvent.click(trigger);

        expect(trigger).toHaveAttribute('aria-expanded', 'false');
        expect(onOpenChange).not.toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ open: true }));
        unmount();
      } finally {
        host.remove();
      }
    });

    it('keeps the cleanup returned by a callback ref on a child nested in a Tooltip', () => {
      const cleanup = jest.fn();
      const ref = jest.fn((_node: HTMLButtonElement | null) => cleanup);
      const Example = ({ label }: { label: string }) => (
        <Popover>
          <PopoverTrigger>
            <Tooltip content="Tooltip" relationship="description">
              <button ref={ref}>{label}</button>
            </Tooltip>
          </PopoverTrigger>
          <PopoverSurface>Content</PopoverSurface>
        </Popover>
      );
      const { getByRole, rerender, unmount } = render(<Example label="Trigger" />);

      expect(ref).toHaveBeenCalledTimes(1);
      expect(ref).toHaveBeenCalledWith(getByRole('button'));

      rerender(<Example label="Trigger 2" />);
      expect(ref).toHaveBeenCalledTimes(1);
      expect(cleanup).not.toHaveBeenCalled();

      unmount();
      expect(cleanup).toHaveBeenCalledTimes(1);
      expect(ref).not.toHaveBeenCalledWith(null);
    });

    it('does not toggle when the child onClick prevents default', () => {
      const onOpenChange = jest.fn();
      const { getByText } = render(
        <Popover onOpenChange={onOpenChange}>
          <PopoverTrigger>
            <button onClick={e => e.preventDefault()}>Trigger</button>
          </PopoverTrigger>
          <PopoverSurface>Content</PopoverSurface>
        </Popover>,
      );

      fireEvent.click(getByText('Trigger'));

      expect(onOpenChange).not.toHaveBeenCalled();
      expect(getByText('Trigger')).toHaveAttribute('aria-expanded', 'false');
    });

    it('preserves the child pointerdown and mousedown handlers', () => {
      const onPointerDown = jest.fn();
      const onMouseDown = jest.fn();
      const { getByText } = render(
        <Popover>
          <PopoverTrigger>
            <button onPointerDown={onPointerDown} onMouseDown={onMouseDown}>
              Trigger
            </button>
          </PopoverTrigger>
          <PopoverSurface>Content</PopoverSurface>
        </Popover>,
      );

      firePointerDown(getByText('Trigger'));
      fireEvent.mouseDown(getByText('Trigger'));

      expect(onPointerDown).toHaveBeenCalledTimes(1);
      expect(onMouseDown).toHaveBeenCalledTimes(1);
    });
  });
});
