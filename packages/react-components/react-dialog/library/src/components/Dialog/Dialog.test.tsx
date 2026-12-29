import * as React from 'react';
import { fireEvent, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Dialog } from './Dialog';
import type { DialogProps } from './Dialog.types';
import { isConformant } from '../../testing/isConformant';
import { DialogTrigger } from '../DialogTrigger/DialogTrigger';
import { makeStyles, mergeClasses } from '@griffel/react';
import type { DialogSurfaceProps } from '../../DialogSurface';
import { DialogSurface } from '../../DialogSurface';

describe('Dialog', () => {
  isConformant<DialogProps>({
    Component: Dialog,
    displayName: 'Dialog',
    disabledTests: [
      // Dialog does not render DOM elements
      'component-handles-ref',
      'component-has-root-ref',
      'component-handles-classname',
      'component-has-static-classnames-object',
      // TODO:
      // onOpenChange: A second (data) argument cannot be a union
      'consistent-callback-args',
      // Dialog does not have own styles
      'make-styles-overrides-win',
    ],
  });

  it('renders a default state', () => {
    const result = render(
      <Dialog>
        <div>Default Dialog</div>
      </Dialog>,
    );
    expect(result.container).toMatchSnapshot();
  });

  it('Testing DialogSurface with toBeVisible works as expected', () => {
    // eslint-disable-next-line @griffel/styles-file
    const useStyles = makeStyles({
      root: {
        left: '2px',
      },
    });
    const CustomDialogSurface = React.forwardRef<HTMLDivElement, DialogSurfaceProps>((props, ref) => {
      const styles = useStyles();
      return <DialogSurface ref={ref} className={mergeClasses(styles.root, props.className)} {...props} />;
    });

    const result = render(
      <Dialog>
        <DialogTrigger disableButtonEnhancement>
          <button data-testid="trigger">Open dialog</button>
        </DialogTrigger>
        <CustomDialogSurface>
          <div data-testid="surface-content">content in surface</div>

          <DialogTrigger>
            <button data-testid="trigger-close">Close dialog</button>
          </DialogTrigger>
        </CustomDialogSurface>
      </Dialog>,
    );

    fireEvent.click(result.getByTestId('trigger'));

    expect(result.getByTestId('surface-content')).toBeInTheDocument();
    expect(result.getByTestId('surface-content')).toBeVisible();

    fireEvent.click(result.getByTestId('trigger-close'));
    expect(result.queryByTestId('surface-content')).toBeNull();
  });

  it.each([
    ['alert', 'alertdialog'],
    ['modal', 'dialog'],
  ] as const)('should focus the surface of an open %s dialog on a backdrop click', (modalType, role) => {
    const onOpenChange = jest.fn();
    const { getByRole, getByTestId } = render(
      <Dialog open modalType={modalType} onOpenChange={onOpenChange}>
        <DialogSurface backdrop={{ 'data-testid': 'backdrop' } as DialogSurfaceProps['backdrop']}>
          <button>Inside</button>
        </DialogSurface>
      </Dialog>,
    );

    getByRole('button', { name: 'Inside' }).focus();
    userEvent.click(getByTestId('backdrop'));

    expect(document.activeElement).toBe(getByRole(role));

    userEvent.keyboard('{esc}');
    expect(onOpenChange).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ type: 'escapeKeyDown' }),
    );
  });

  it('should blur a field before a backdrop click closes a modal dialog', () => {
    const calls: string[] = [];
    const { getByRole, getByTestId } = render(
      <Dialog defaultOpen onOpenChange={(_, data) => calls.push(data.type)}>
        <DialogSurface backdrop={{ 'data-testid': 'backdrop' } as DialogSurfaceProps['backdrop']}>
          <input aria-label="Name" onBlur={() => calls.push('blur')} />
        </DialogSurface>
      </Dialog>,
    );

    getByRole('textbox').focus();
    userEvent.click(getByTestId('backdrop'));

    expect(calls).toEqual(['blur', 'backdropClick']);
  });

  it.each(['onClick', 'onOpenChange'])('should not take back a focus that the app moves out in %s', handler => {
    const focusOutside = () => document.getElementById('outside')?.focus();
    const { getByRole, getByTestId } = render(
      <>
        <button id="outside">Outside</button>
        <Dialog open onOpenChange={handler === 'onOpenChange' ? focusOutside : undefined}>
          <DialogSurface
            backdrop={
              {
                'data-testid': 'backdrop',
                onClick: handler === 'onClick' ? focusOutside : undefined,
              } as DialogSurfaceProps['backdrop']
            }
          >
            <button>Inside</button>
          </DialogSurface>
        </Dialog>
      </>,
    );

    userEvent.click(getByTestId('backdrop'));

    expect(document.activeElement).toBe(getByRole('button', { name: 'Outside', hidden: true }));
  });

  it('should leave the focus in the dialog when the mousedown on the backdrop is prevented', () => {
    const { getByRole, getByTestId } = render(
      <Dialog defaultOpen modalType="alert">
        <DialogSurface
          backdrop={
            {
              'data-testid': 'backdrop',
              onMouseDown: (event: React.MouseEvent) => event.preventDefault(),
            } as DialogSurfaceProps['backdrop']
          }
        >
          <input aria-label="Name" />
        </DialogSurface>
      </Dialog>,
    );

    getByRole('textbox').focus();
    userEvent.click(getByTestId('backdrop'));

    expect(document.activeElement).toBe(getByRole('textbox'));
  });

  it('should let the content of the backdrop take the focus', () => {
    const { getByRole } = render(
      <Dialog defaultOpen modalType="alert">
        <DialogSurface backdrop={{ children: <input aria-label="On the backdrop" /> }}>
          <button>Inside</button>
        </DialogSurface>
      </Dialog>,
    );

    const input = getByRole('textbox', { hidden: true });
    userEvent.click(input);

    expect(document.activeElement).toBe(input);
  });

  it('should not move the focus on a backdrop click in a non-modal dialog', () => {
    const { getByRole, getByTestId } = render(
      <Dialog defaultOpen modalType="non-modal">
        <DialogSurface backdrop={{ 'data-testid': 'backdrop' } as DialogSurfaceProps['backdrop']}>
          <button>Inside</button>
        </DialogSurface>
      </Dialog>,
    );

    getByRole('button', { name: 'Inside' }).focus();
    userEvent.click(getByTestId('backdrop'));

    expect(document.activeElement).toBe(document.body);
  });
});
