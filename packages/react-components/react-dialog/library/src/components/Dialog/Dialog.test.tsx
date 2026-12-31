import * as React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { Portal } from '@fluentui/react-portal';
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

  it('keeps the focus where it is when modalType changes while the dialog is open', () => {
    const Example = () => {
      const [value, setValue] = React.useState('');
      return (
        <Dialog defaultOpen modalType={value ? 'alert' : 'modal'}>
          <DialogSurface>
            <button>First</button>
            <input aria-label="name" value={value} onChange={e => setValue(e.target.value)} />
          </DialogSurface>
        </Dialog>
      );
    };
    const { getByLabelText } = render(<Example />);

    userEvent.type(getByLabelText('name'), 'abc');

    expect(getByLabelText('name')).toHaveFocus();
    expect((getByLabelText('name') as HTMLInputElement).value).toBe('abc');
  });

  it.each(['dialog', 'portal'])(
    'keeps the focus in a portal when modalType changes and only the %s is in a shadow root',
    inShadowRoot => {
      const host = document.body.appendChild(document.createElement('div'));
      const mountNode = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('div'));
      const inputRef = React.createRef<HTMLInputElement>();
      const Example = ({ modalType }: Pick<DialogProps, 'modalType'>) => (
        <Dialog defaultOpen modalType={modalType}>
          <DialogSurface mountNode={inShadowRoot === 'dialog' ? mountNode : undefined}>
            <button>First</button>
            <Portal mountNode={inShadowRoot === 'portal' ? mountNode : undefined}>
              <input aria-label="name" ref={inputRef} />
            </Portal>
          </DialogSurface>
        </Dialog>
      );
      const { rerender } = render(<Example modalType="modal" />);
      const input = inputRef.current as HTMLInputElement;
      input.focus();

      rerender(<Example modalType="alert" />);

      expect((input.getRootNode() as Document | ShadowRoot).activeElement).toBe(input);
      host.remove();
    },
  );

  // jsdom has no layout, so the dialog surface gets the focus instead of its first button
  it('moves the focus into the dialog on each open, and on a change of modalType when it is outside', () => {
    const Example = ({ open, modalType }: { open: boolean; modalType: DialogProps['modalType'] }) => (
      <>
        <button>Outside</button>
        <Dialog open={open} modalType={modalType} unmountOnClose={false}>
          <DialogSurface>
            <button>Inside</button>
          </DialogSurface>
        </Dialog>
      </>
    );
    const { getByText, getByRole, rerender } = render(<Example open modalType="non-modal" />);

    getByText('Outside').focus();
    rerender(<Example open modalType="modal" />);
    expect(getByRole('dialog')).toHaveFocus();

    rerender(<Example open={false} modalType="modal" />);
    getByText('Inside').focus();
    rerender(<Example open modalType="modal" />);
    expect(getByRole('dialog')).toHaveFocus();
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
});
