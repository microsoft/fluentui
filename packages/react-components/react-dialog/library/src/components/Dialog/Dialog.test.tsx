import * as React from 'react';
import { fireEvent, render } from '@testing-library/react';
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

  describe('surfaceMotion compatibility', () => {
    let originalAnimate: typeof HTMLElement.prototype.animate;
    let animateSpy: jest.SpyInstance;

    beforeAll(() => {
      originalAnimate = HTMLElement.prototype.animate;
      HTMLElement.prototype.animate = () =>
        ({
          cancel: jest.fn(),
          finish: jest.fn(),
          persist: jest.fn(),
          onfinish: null,
          oncancel: null,
        } as unknown as Animation);
    });

    beforeEach(() => {
      animateSpy = jest.spyOn(HTMLElement.prototype, 'animate');
    });

    afterEach(() => {
      animateSpy.mockRestore();
    });

    afterAll(() => {
      HTMLElement.prototype.animate = originalAnimate;
    });

    it('preserves default 0.85 dialog surface scale when no scale prop is passed', () => {
      render(
        <Dialog open>
          <DialogSurface backdropMotion={null}>Surface</DialogSurface>
        </Dialog>,
      );

      expect(animateSpy).toHaveBeenCalledWith([{ scale: 0.85 }, { scale: 1 }], expect.any(Object));
    });

    it('maps deprecated outScale (including 0) to enter and exit scale keyframes', () => {
      const { rerender } = render(
        <Dialog open surfaceMotion={{ outScale: 0 }}>
          <DialogSurface backdropMotion={null}>Surface</DialogSurface>
        </Dialog>,
      );

      expect(animateSpy).toHaveBeenCalledWith([{ scale: 0 }, { scale: 1 }], expect.any(Object));

      animateSpy.mockClear();
      rerender(
        <Dialog open={false} surfaceMotion={{ outScale: 0 }}>
          <DialogSurface backdropMotion={null}>Surface</DialogSurface>
        </Dialog>,
      );

      expect(animateSpy).toHaveBeenCalledWith([{ scale: 1 }, { scale: 0 }], expect.any(Object));
    });

    it('prefers explicit fromScale/toScale over deprecated outScale per endpoint', () => {
      const { rerender } = render(
        <Dialog open surfaceMotion={{ outScale: 0.4, fromScale: 0.6 }}>
          <DialogSurface backdropMotion={null}>Surface</DialogSurface>
        </Dialog>,
      );

      expect(animateSpy).toHaveBeenCalledWith([{ scale: 0.6 }, { scale: 1 }], expect.any(Object));

      animateSpy.mockClear();
      rerender(
        <Dialog open={false} surfaceMotion={{ outScale: 0.4, fromScale: 0.6 }}>
          <DialogSurface backdropMotion={null}>Surface</DialogSurface>
        </Dialog>,
      );

      expect(animateSpy).toHaveBeenCalledWith([{ scale: 1 }, { scale: 0.4 }], expect.any(Object));
    });

    it('supports deprecated outScale through a surfaceMotion render function', () => {
      render(
        <Dialog
          open
          surfaceMotion={{
            children: (Component, motionProps) => (
              // eslint-disable-next-line @typescript-eslint/no-deprecated
              <Component {...motionProps} outScale={0.5} />
            ),
          }}
        >
          <DialogSurface backdropMotion={null}>Surface</DialogSurface>
        </Dialog>,
      );

      expect(animateSpy).toHaveBeenCalledWith([{ scale: 0.5 }, { scale: 1 }], expect.any(Object));
    });
  });
});
