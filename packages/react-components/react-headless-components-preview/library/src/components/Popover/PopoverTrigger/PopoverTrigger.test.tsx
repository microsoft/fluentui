import * as React from 'react';
import { act, render, fireEvent, waitFor } from '@testing-library/react';
import { Popover } from '../Popover';
import { PopoverTrigger } from './PopoverTrigger';
import { PopoverSurface } from '../PopoverSurface/PopoverSurface';

// jsdom has no `PointerEvent`, so `fireEvent` drops `pointerId` (and `button` for pointer events).
const firePointer =
  (type: string) =>
  (target: Element | Document, { pointerId, ...init }: MouseEventInit & { pointerId?: number } = {}) => {
    const ev = new MouseEvent(type, { bubbles: true, cancelable: true, ...init });
    Object.defineProperty(ev, 'pointerId', { value: pointerId });
    return fireEvent(target, ev);
  };
const firePointerDown = firePointer('pointerdown');
const firePointerUp = firePointer('pointerup');
const firePointerCancel = firePointer('pointercancel');
const fireContextMenu = firePointer('contextmenu');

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

    it('waits for the originating pointer to release the right button', () => {
      const onOpenChange = jest.fn();
      const { getByText } = renderContext(onOpenChange);
      const trigger = getByText('Trigger');

      firePointerDown(trigger, { button: 2, pointerId: 1 });
      fireContextMenu(trigger, { button: 2, pointerId: 1 });
      firePointerUp(document, { button: 2, pointerId: 7 });
      firePointerCancel(document, { pointerId: 7 });
      expect(onOpenChange).not.toHaveBeenCalled();

      firePointerUp(document, { button: 2, pointerId: 1 });
      expect(onOpenChange).toHaveBeenCalledTimes(1);
      expect(onOpenChange).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ open: true }));
    });

    it('drops the pending opening when a chorded press ends with another button', () => {
      const onOpenChange = jest.fn();
      const { getByText } = renderContext(onOpenChange);
      const trigger = getByText('Trigger');

      firePointerDown(trigger, { button: 2, pointerId: 1 });
      fireContextMenu(trigger, { button: 2, pointerId: 1 });
      firePointerUp(document, { button: 0, pointerId: 1 });
      firePointerUp(document, { button: 2, pointerId: 1 });

      expect(onOpenChange).not.toHaveBeenCalled();

      fireContextMenu(trigger, { button: 2, buttons: 0, pointerId: 1 });
      expect(onOpenChange).toHaveBeenCalledTimes(1);
    });

    it('drops the pending opening and secondary button tracking when the window loses focus', () => {
      const onOpenChange = jest.fn();
      const { getByText } = renderContext(onOpenChange);
      const trigger = getByText('Trigger');

      firePointerDown(trigger, { button: 2, pointerId: 1 });
      fireContextMenu(trigger, { button: 2, pointerId: 1 });
      fireEvent.blur(window);
      firePointerUp(document, { button: 2, pointerId: 1 });
      expect(onOpenChange).not.toHaveBeenCalled();

      firePointerDown(trigger, { button: 2, pointerId: 1 });
      fireEvent.blur(window);
      fireContextMenu(trigger, { button: 2, buttons: 0, pointerId: 1 });
      expect(onOpenChange).toHaveBeenCalledTimes(1);
    });

    it('waits for the releasing pointer of a later contextmenu that skipped pointerdown', () => {
      const onOpenChange = jest.fn();
      const { getByText } = render(
        <Popover openOnContext open={false} onOpenChange={onOpenChange}>
          <PopoverTrigger disableButtonEnhancement>
            <button>Trigger</button>
          </PopoverTrigger>
          <PopoverSurface>Content</PopoverSurface>
        </Popover>,
      );
      const trigger = getByText('Trigger');

      firePointerDown(trigger, { button: 2, pointerId: 1 });
      fireContextMenu(trigger, { button: 2, pointerId: 1 });
      firePointerUp(document, { button: 2, pointerId: 1 });
      expect(onOpenChange).toHaveBeenCalledTimes(1);

      fireContextMenu(trigger, { button: 2, buttons: 2, pointerId: 7 });
      firePointerUp(document, { button: 2, pointerId: 1 });
      expect(onOpenChange).toHaveBeenCalledTimes(1);

      firePointerUp(document, { button: 2, pointerId: 7 });
      expect(onOpenChange).toHaveBeenCalledTimes(2);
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
      firePointerUp(document, { button: 2 });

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
