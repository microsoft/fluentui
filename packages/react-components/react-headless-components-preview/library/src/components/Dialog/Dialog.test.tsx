import * as React from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import { createPortal } from 'react-dom';
import { isConformant } from '../../testing/isConformant';
import { Dialog } from './Dialog';
import { DialogSurface, useDialogSurface } from './DialogSurface';
import { DialogHeader } from './DialogHeader';
import { DialogTitle } from './DialogTitle';
import { DialogBody } from './DialogBody';
import { DialogActions } from './DialogActions';
import { DialogTrigger } from './DialogTrigger';

describe('Dialog', () => {
  isConformant({
    Component: Dialog,
    displayName: 'Dialog',
    disabledTests: [
      // Dialog does not render DOM elements
      'component-handles-ref',
      'component-has-root-ref',
      'component-handles-classname',
      'component-has-static-classnames-object',
      'consistent-callback-args',
      'make-styles-overrides-win',
    ],
    requiredProps: {
      children: <DialogSurface>Dialog content</DialogSurface>,
    },
  });

  it('renders a default state', () => {
    const result = render(
      <Dialog defaultOpen>
        <DialogSurface>
          <DialogHeader>
            <DialogTitle>Default Dialog</DialogTitle>
            <DialogBody>This is a default dialog</DialogBody>
            <DialogActions>
              <DialogTrigger>
                <button>Close</button>
              </DialogTrigger>
            </DialogActions>
          </DialogHeader>
        </DialogSurface>
      </Dialog>,
    );
    const dialog = result.getByRole('dialog');

    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveTextContent('Default Dialog');
  });

  it('uses trigger defaults based on placement', () => {
    const result = render(
      <Dialog defaultOpen>
        <DialogTrigger>
          <button>Open dialog</button>
        </DialogTrigger>
        <DialogSurface>
          <DialogBody>
            <DialogTitle>Dialog title</DialogTitle>
            <DialogActions>
              <DialogTrigger>
                <button>Close dialog</button>
              </DialogTrigger>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>,
    );

    const openButton = result.getByRole('button', { name: 'Open dialog' });
    const closeButton = result.getByRole('button', { name: 'Close dialog' });

    expect(openButton).toHaveAttribute('aria-haspopup', 'dialog');
    expect(closeButton).not.toHaveAttribute('aria-haspopup');
  });

  it('wires DialogTitle id to DialogSurface aria-labelledby', () => {
    const result = render(
      <Dialog defaultOpen>
        <DialogSurface>
          <DialogTitle>Accessible title</DialogTitle>
          <DialogBody>Body</DialogBody>
        </DialogSurface>
      </Dialog>,
    );

    const dialog = result.getByRole('dialog', { name: 'Accessible title' });
    const title = result.getByRole('heading', { name: 'Accessible title' });

    expect(title).toHaveAttribute('id');
    expect(dialog).toHaveAttribute('aria-labelledby', title.getAttribute('id'));
  });

  it('does not set aria-labelledby when aria-label is provided', () => {
    const result = render(
      <Dialog defaultOpen>
        <DialogSurface aria-label="Custom dialog label">
          <DialogTitle>Hidden from name computation</DialogTitle>
        </DialogSurface>
      </Dialog>,
    );

    const dialog = result.getByRole('dialog', { name: 'Custom dialog label' });

    expect(dialog).not.toHaveAttribute('aria-labelledby');
  });

  it('reports a native modal close, e.g. from a form with method="dialog"', () => {
    const onOpenChange = jest.fn();
    const { getByRole } = render(
      <Dialog open onOpenChange={onOpenChange}>
        <DialogSurface aria-label="Dialog">Content</DialogSurface>
      </Dialog>,
    );
    const surface = getByRole('dialog', { hidden: true });

    surface.removeAttribute('open');
    fireEvent(surface, new Event('close'));

    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ type: 'surfaceToggle', open: false }),
    );
  });

  it('reports Escape once as escapeKeyDown and keeps the dialog open for the consumer to decide', () => {
    const onOpenChange = jest.fn();
    const { getByRole, getByText } = render(
      <Dialog open onOpenChange={onOpenChange}>
        <DialogSurface aria-label="Dialog">
          <button>Inside</button>
        </DialogSurface>
      </Dialog>,
    );
    const surface = getByRole('dialog', { hidden: true });

    fireEvent.keyDown(getByText('Inside'), { key: 'Escape' });
    const cancelEvent = new Event('cancel', { cancelable: true });
    fireEvent(surface, cancelEvent);

    expect(cancelEvent.defaultPrevented).toBe(true);
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ type: 'escapeKeyDown', open: false }),
    );
  });

  it('returns focus to the element focused before opening a non-modal dialog, even if focus moved outside', () => {
    const Example = ({ open }: { open: boolean }) => (
      <>
        <button>Trigger</button>
        <input aria-label="Elsewhere" />
        <Dialog open={open} modalType="non-modal">
          <DialogSurface aria-label="Dialog">Content</DialogSurface>
        </Dialog>
      </>
    );
    const { getByText, getByLabelText, rerender } = render(<Example open={false} />);
    const trigger = getByText('Trigger');
    trigger.focus();

    rerender(<Example open />);
    getByLabelText('Elsewhere').focus();
    rerender(<Example open={false} />);

    expect(trigger).toHaveFocus();
  });

  describe('backdrop click', () => {
    const renderModal = () => {
      const onOpenChange = jest.fn();
      const result = render(
        <Dialog open onOpenChange={onOpenChange}>
          <DialogSurface aria-label="Dialog">
            <p>Selectable text</p>
          </DialogSurface>
        </Dialog>,
      );
      const surface = result.getByRole('dialog', { hidden: true });
      surface.getBoundingClientRect = () =>
        ({ left: 100, top: 100, right: 300, bottom: 300, width: 200, height: 200, x: 100, y: 100 } as DOMRect);
      // jsdom has no PointerEvent
      const pointerDown = (target: Element, clientX: number, clientY: number) =>
        fireEvent(target, new MouseEvent('pointerdown', { bubbles: true, cancelable: true, clientX, clientY }));
      return { ...result, onOpenChange, surface, pointerDown };
    };

    it('closes on a press and click on the backdrop', () => {
      const { onOpenChange, surface, pointerDown } = renderModal();

      pointerDown(surface, 10, 10);
      fireEvent.click(surface, { clientX: 10, clientY: 10, detail: 1 });

      expect(onOpenChange).toHaveBeenCalledTimes(1);
      expect(onOpenChange).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ type: 'backdropClick', open: false }),
      );
    });

    it('does not close when a press inside the dialog ends on the backdrop, e.g. selecting text', () => {
      const { onOpenChange, surface, pointerDown, getByText } = renderModal();

      pointerDown(getByText('Selectable text'), 150, 150);
      fireEvent.click(surface, { clientX: 10, clientY: 10, detail: 1 });

      expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('does not close on a click without a press, e.g. from the keyboard', () => {
      const { onOpenChange, surface, pointerDown } = renderModal();

      fireEvent.click(surface, { clientX: 0, clientY: 0, detail: 0 });
      pointerDown(surface, 10, 10);
      fireEvent.click(surface, { clientX: 0, clientY: 0, detail: 0 });

      expect(onOpenChange).not.toHaveBeenCalled();
    });
  });

  it('reports a close request other than an Escape keydown, e.g. Android back, and keeps the dialog open', () => {
    const onOpenChange = jest.fn();
    const { getByRole } = render(
      <Dialog open onOpenChange={onOpenChange}>
        <DialogSurface aria-label="Dialog">Content</DialogSurface>
      </Dialog>,
    );
    const surface = getByRole('dialog', { hidden: true });

    const cancelEvent = new Event('cancel', { cancelable: true });
    fireEvent(surface, cancelEvent);

    expect(cancelEvent.defaultPrevented).toBe(true);
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ type: 'surfaceToggle', open: false, event: cancelEvent }),
    );
  });

  it('handles close requests on a <dialog> that React replaced', () => {
    const onOpenChange = jest.fn();
    const Example = ({ surfaceKey }: { surfaceKey: string }) => (
      <Dialog open onOpenChange={onOpenChange}>
        <DialogSurface key={surfaceKey} aria-label="Dialog">
          Content
        </DialogSurface>
      </Dialog>
    );
    const { getByRole, rerender } = render(<Example surfaceKey="first" />);
    const first = getByRole('dialog', { hidden: true });

    rerender(<Example surfaceKey="second" />);
    const second = getByRole('dialog', { hidden: true });
    expect(second).not.toBe(first);

    const cancelEvent = new Event('cancel', { cancelable: true });
    fireEvent(second, cancelEvent);

    expect(cancelEvent.defaultPrevented).toBe(true);
    expect(onOpenChange).toHaveBeenCalledTimes(1);
  });

  it('moves close request handling to a <dialog> node replaced under a mounted surface', () => {
    const onOpenChange = jest.fn();
    // The surface hook stays mounted; only the <dialog> element it renders is replaced.
    const Surface = ({ nodeKey }: { nodeKey: string }) => {
      const state = useDialogSurface({ 'aria-label': 'Dialog', children: 'Content' }, null);
      const { as: _as, ...rootProps } = state.root as typeof state.root & { as?: string };
      return <dialog key={nodeKey} {...rootProps} />;
    };
    const Example = ({ nodeKey }: { nodeKey: string }) => (
      <Dialog open onOpenChange={onOpenChange}>
        <Surface nodeKey={nodeKey} />
      </Dialog>
    );
    const { getByRole, rerender } = render(<Example nodeKey="first" />);
    const first = getByRole('dialog', { hidden: true });

    rerender(<Example nodeKey="second" />);
    const second = getByRole('dialog', { hidden: true });
    expect(second).not.toBe(first);

    const staleCancel = new Event('cancel', { cancelable: true });
    fireEvent(first, staleCancel);
    expect(staleCancel.defaultPrevented).toBe(false);
    expect(onOpenChange).not.toHaveBeenCalled();

    const cancelEvent = new Event('cancel', { cancelable: true });
    fireEvent(second, cancelEvent);
    expect(cancelEvent.defaultPrevented).toBe(true);
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ type: 'surfaceToggle', open: false, event: cancelEvent }),
    );
  });

  it('keeps the tabIndex of DialogSurface and the id of DialogTitle that the consumer passes', () => {
    const { getByRole } = render(
      <Dialog open>
        <DialogSurface tabIndex={0} aria-labelledby="custom-title">
          <DialogTitle id="custom-title">Title</DialogTitle>
        </DialogSurface>
      </Dialog>,
    );

    expect(getByRole('dialog', { hidden: true })).toHaveAttribute('tabindex', '0');
    expect(getByRole('heading', { hidden: true })).toHaveAttribute('id', 'custom-title');
    expect(getByRole('dialog', { name: 'Title' })).toBeInTheDocument();
  });

  it('labels DialogSurface by the custom id of DialogTitle', () => {
    const { getByRole } = render(
      <Dialog open>
        <DialogSurface>
          <DialogTitle id="settings-title">Settings</DialogTitle>
        </DialogSurface>
      </Dialog>,
    );

    const dialog = getByRole('dialog', { name: 'Settings' });
    expect(dialog.getAttribute('aria-labelledby')).toBe('settings-title');
  });

  it('follows a DialogTitle whose custom id mounts, changes and unmounts', () => {
    const Example = ({ titleId }: { titleId?: string | null }) => (
      <Dialog open>
        <DialogSurface>{titleId !== null && <DialogTitle id={titleId}>Settings</DialogTitle>}</DialogSurface>
      </Dialog>
    );
    const { getByRole, rerender } = render(<Example titleId={null} />);
    const generatedId = getByRole('dialog', { hidden: true }).getAttribute('aria-labelledby');
    expect(generatedId).toBeTruthy();

    rerender(<Example titleId="first-title" />);
    expect(getByRole('dialog', { name: 'Settings' })).toHaveAttribute('aria-labelledby', 'first-title');

    rerender(<Example titleId="second-title" />);
    expect(getByRole('dialog', { name: 'Settings' })).toHaveAttribute('aria-labelledby', 'second-title');

    rerender(<Example titleId={undefined} />);
    expect(getByRole('heading', { hidden: true })).toHaveAttribute('id', generatedId);
    expect(getByRole('dialog', { name: 'Settings' })).toHaveAttribute('aria-labelledby', generatedId);

    rerender(<Example titleId="first-title" />);
    rerender(<Example titleId={null} />);
    expect(getByRole('dialog', { hidden: true })).toHaveAttribute('aria-labelledby', generatedId);
  });

  it('keeps an explicit aria-labelledby of DialogSurface over a custom DialogTitle id', () => {
    const { getByRole } = render(
      <Dialog open>
        <DialogSurface aria-labelledby="other-label">
          <span id="other-label">Other</span>
          <DialogTitle id="settings-title">Settings</DialogTitle>
        </DialogSurface>
      </Dialog>,
    );

    expect(getByRole('dialog', { name: 'Other' })).toHaveAttribute('aria-labelledby', 'other-label');
  });

  it('keeps the default tabIndex and title id for explicitly undefined props', () => {
    const { getByRole } = render(
      <Dialog open>
        <DialogSurface tabIndex={undefined}>
          <DialogTitle id={undefined}>Settings</DialogTitle>
        </DialogSurface>
      </Dialog>,
    );

    const dialog = getByRole('dialog', { name: 'Settings' });
    expect(dialog).toHaveAttribute('tabindex', '-1');
    expect(getByRole('heading', { hidden: true }).id).toBeTruthy();
    expect(dialog).toHaveAttribute('aria-labelledby', getByRole('heading', { hidden: true }).id);
  });

  it("keeps the aria-haspopup of a close trigger's child", () => {
    const { getByRole } = render(
      <Dialog open>
        <DialogSurface aria-label="Dialog">
          <DialogTrigger>
            <button aria-haspopup="menu">Close</button>
          </DialogTrigger>
        </DialogSurface>
      </Dialog>,
    );

    expect(getByRole('button', { name: 'Close', hidden: true })).toHaveAttribute('aria-haspopup', 'menu');
  });

  it('locks the scroll of the document that the dialog renders into', () => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const frameDocument = iframe.contentDocument!;
    const Example = ({ open }: { open: boolean }) => (
      <Dialog open={open}>
        <DialogSurface aria-label="Dialog">Content</DialogSurface>
      </Dialog>
    );
    // No Provider: the target document is the main document.
    const { rerender, unmount } = render(<Example open />, { container: frameDocument.body });

    expect(frameDocument.body.style.overflow).toBe('visible clip');
    expect(document.body.style.overflow).toBe('');

    rerender(<Example open={false} />);
    expect(frameDocument.body.style.overflow).toBe('');

    unmount();
    iframe.remove();
  });

  it('moves the scroll lock to the document of a <dialog> that replaces the one of a mounted open surface', () => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const frameDocument = iframe.contentDocument!;
    // The surface hook stays mounted; only the <dialog> element it renders moves to another document.
    const Surface = ({ inFrame }: { inFrame: boolean }) => {
      const state = useDialogSurface({ 'aria-label': 'Dialog', children: 'Content' }, null);
      const { as: _as, ...rootProps } = state.root as typeof state.root & { as?: string };
      return createPortal(<dialog key={String(inFrame)} {...rootProps} />, (inFrame ? frameDocument : document).body);
    };
    const Example = ({ open, inFrame }: { open: boolean; inFrame: boolean }) => (
      <Dialog open={open}>
        <Surface inFrame={inFrame} />
      </Dialog>
    );
    const { rerender, unmount } = render(<Example open inFrame={false} />);
    expect(document.body.style.overflow).toBe('visible clip');
    expect(frameDocument.body.style.overflow).toBe('');

    rerender(<Example open inFrame />);
    expect(document.body.style.overflow).toBe('');
    expect(frameDocument.body.style.overflow).toBe('visible clip');

    rerender(<Example open={false} inFrame />);
    expect(document.body.style.overflow).toBe('');
    expect(frameDocument.body.style.overflow).toBe('');

    rerender(<Example open inFrame />);
    expect(frameDocument.body.style.overflow).toBe('visible clip');
    unmount();
    expect(document.body.style.overflow).toBe('');
    expect(frameDocument.body.style.overflow).toBe('');
    iframe.remove();
  });

  it('returns focus to the element focused before opening when an open modal dialog unmounts', async () => {
    const Example = ({ mounted }: { mounted: boolean }) => (
      <>
        <button>Trigger</button>
        {mounted && (
          <Dialog open>
            <DialogSurface aria-label="Dialog">
              <button>Inside</button>
            </DialogSurface>
          </Dialog>
        )}
      </>
    );
    const { getByText, rerender } = render(<Example mounted={false} />);
    getByText('Trigger').focus();
    rerender(<Example mounted />);
    getByText('Inside').focus();

    rerender(<Example mounted={false} />);
    await act(async () => undefined);

    expect(getByText('Trigger')).toHaveFocus();
  });

  it('keeps dialog mounted after close when unmountOnClose is false', () => {
    const result = render(
      <Dialog unmountOnClose={false}>
        <DialogTrigger>
          <button>Open dialog</button>
        </DialogTrigger>
        <DialogSurface>
          <DialogTitle>Dialog title</DialogTitle>
          <DialogActions>
            <DialogTrigger>
              <button>Close dialog</button>
            </DialogTrigger>
          </DialogActions>
        </DialogSurface>
      </Dialog>,
    );

    const openButton = result.getByRole('button', { name: 'Open dialog' });
    fireEvent.click(openButton);

    expect(result.getByRole('dialog', { name: 'Dialog title' })).toBeInTheDocument();

    const closeButton = result.getByRole('button', { name: 'Close dialog' });
    fireEvent.click(closeButton);

    const dialogElement = result.container.querySelector('dialog');

    expect(dialogElement).toBeInTheDocument();
    expect(dialogElement).not.toHaveAttribute('open');
  });

  it('mounts a closed surface when unmountOnClose changes to false', () => {
    const result = render(
      <Dialog>
        <DialogSurface>Preserved content</DialogSurface>
      </Dialog>,
    );
    expect(result.container.querySelector('dialog')).not.toBeInTheDocument();

    result.rerender(
      <Dialog unmountOnClose={false}>
        <DialogSurface>Preserved content</DialogSurface>
      </Dialog>,
    );
    expect(result.container.querySelector('dialog')).toBeInTheDocument();
    expect(result.container.querySelector('dialog')).not.toHaveAttribute('open');
  });
});
