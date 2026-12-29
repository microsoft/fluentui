import * as React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { isConformant } from '../../testing/isConformant';
import { Dialog } from './Dialog';
import { DialogSurface } from './DialogSurface';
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

  it('closes only the innermost nested dialog on Escape, then the outer one', () => {
    const onOuterOpenChange = jest.fn();
    const onInnerOpenChange = jest.fn();
    const Example = () => {
      const [innerOpen, setInnerOpen] = React.useState(true);
      return (
        <Dialog defaultOpen onOpenChange={onOuterOpenChange}>
          <DialogSurface aria-label="Outer">
            <button>Outer control</button>
            <Dialog
              open={innerOpen}
              onOpenChange={(event, data) => {
                onInnerOpenChange(event, data);
                setInnerOpen(data.open);
              }}
            >
              <DialogSurface aria-label="Inner">
                <button>Inner control</button>
              </DialogSurface>
            </Dialog>
          </DialogSurface>
        </Dialog>
      );
    };
    const { getByText } = render(<Example />);

    expect(fireEvent.keyDown(getByText('Inner control'), { key: 'Escape' })).toBe(false);
    expect(onInnerOpenChange).toHaveBeenCalledTimes(1);
    expect(onOuterOpenChange).not.toHaveBeenCalled();

    fireEvent.keyDown(getByText('Outer control'), { key: 'Escape' });
    expect(onOuterOpenChange).toHaveBeenCalledTimes(1);
    expect(onInnerOpenChange).toHaveBeenCalledTimes(1);
  });

  it('keeps the outer dialog open when a nested dialog vetoes Escape', () => {
    const onOuterOpenChange = jest.fn();
    const onInnerOpenChange = jest.fn();
    const { getByText } = render(
      <Dialog open onOpenChange={onOuterOpenChange}>
        <DialogSurface aria-label="Outer">
          <Dialog open onOpenChange={onInnerOpenChange}>
            <DialogSurface aria-label="Inner">
              <button>Inner control</button>
            </DialogSurface>
          </Dialog>
        </DialogSurface>
      </Dialog>,
    );

    fireEvent.keyDown(getByText('Inner control'), { key: 'Escape' });
    fireEvent.keyDown(getByText('Inner control'), { key: 'Escape' });

    expect(onInnerOpenChange).toHaveBeenCalledTimes(2);
    expect(onOuterOpenChange).not.toHaveBeenCalled();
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
