import * as React from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import { useToastController } from '@fluentui/react-toast';
import { isConformant } from '../../../testing/isConformant';
import { Toaster } from './Toaster';

describe('Toaster', () => {
  isConformant({
    Component: Toaster,
    displayName: 'Toaster',
    disabledTests: [
      // Toaster is a wrapper that does not expose a single root element.
      'component-has-root-ref',
      'component-handles-ref',
      'component-handles-classname',
      'component-has-static-classnames-object',
      'make-styles-overrides-win',
      // Toaster is exported from `toast.ts` rather than top-level `toaster.ts`.
      'has-top-level-file-extra',
      'export-map-entry-exists',
    ],
  });

  it('mounts an aria-live region on document.body by default', () => {
    // AriaLiveAnnouncer attaches its live region directly to document.body
    // (not inside the Toaster's React tree) so a single shared region serves
    // the whole app. The DOM fallback path only renders an assertive region;
    // polite messages on browsers without `ariaNotify` are announced assertively.
    const { baseElement } = render(<Toaster />);

    expect(baseElement.querySelector('[aria-live="assertive"]')).not.toBeNull();
  });

  it('does not render position containers when there are no toasts', () => {
    const { container } = render(<Toaster />);

    expect(container.querySelector('[data-toaster-position]')).toBeNull();
  });

  it('does not mount its own live region when a custom `announce` prop is supplied', () => {
    const before = document.body.querySelectorAll('[aria-live]').length;

    render(<Toaster announce={jest.fn()} />);

    expect(document.body.querySelectorAll('[aria-live]').length).toBe(before);
  });

  it('uses list semantics with native block-axis focusgroup navigation', () => {
    let dispatchToast: ReturnType<typeof useToastController>['dispatchToast'];
    const Test = () => {
      dispatchToast = useToastController().dispatchToast;
      return <Toaster />;
    };
    const { getByRole } = render(<Test />);

    act(() => {
      dispatchToast('toast', { timeout: -1 });
    });

    expect(getByRole('list')).toHaveAttribute('focusgroup', 'toolbar block itemcontrols');
  });

  it('limits the number of rendered toasts', () => {
    let dispatchToast: ReturnType<typeof useToastController>['dispatchToast'];
    const toasterId = 'limited-toaster';
    const Test = () => {
      dispatchToast = useToastController(toasterId).dispatchToast;
      return <Toaster toasterId={toasterId} limit={1} />;
    };
    const { queryByText } = render(<Test />);

    act(() => {
      dispatchToast('first toast', { toastId: 'first', timeout: -1 });
      dispatchToast('second toast', { toastId: 'second', timeout: -1 });
    });

    expect(queryByText('first toast')).not.toBeNull();
    expect(queryByText('second toast')).toBeNull();
  });

  it('does not forward toaster options to toast container elements', () => {
    let dispatchToast: ReturnType<typeof useToastController>['dispatchToast'];
    const toasterId = 'options-toaster';
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const Test = () => {
        dispatchToast = useToastController(toasterId).dispatchToast;
        return <Toaster toasterId={toasterId} limit={1} shortcuts={{ focus: () => false }} />;
      };
      const { getByRole } = render(<Test />);

      act(() => {
        dispatchToast('toast', { toastId: 'options-toast', timeout: -1 });
      });

      const toast = getByRole('listitem');
      expect(toast).not.toHaveAttribute('limit');
      expect(toast).not.toHaveAttribute('shortcuts');
      expect(error).not.toHaveBeenCalled();
    } finally {
      error.mockRestore();
    }
  });

  it('forwards default toast options to toast state', () => {
    let dispatchToast: ReturnType<typeof useToastController>['dispatchToast'];
    const onStatusChange = jest.fn();
    const toasterId = 'default-options-toaster';
    const Test = () => {
      dispatchToast = useToastController(toasterId).dispatchToast;
      return (
        <Toaster
          toasterId={toasterId}
          position="top"
          timeout={1000}
          pauseOnWindowBlur
          pauseOnHover={false}
          priority={1}
          offset={{ horizontal: 10 }}
        />
      );
    };
    render(<Test />);

    act(() => {
      dispatchToast('toast with defaults', { toastId: 'defaults', onStatusChange });
    });

    expect(onStatusChange).toHaveBeenCalledWith(
      null,
      expect.objectContaining({
        position: 'top',
        timeout: 1000,
        pauseOnWindowBlur: true,
        pauseOnHover: false,
        priority: 1,
      }),
    );
    expect(onStatusChange.mock.calls[0][1]).not.toHaveProperty('offset');
  });

  it('keeps internal position props and gives each position its own id', () => {
    let dispatchToast: ReturnType<typeof useToastController>['dispatchToast'];
    const toasterId = 'root-props-toaster';
    const onKeyDown = jest.fn();
    const rootProps = { id: 'toaster', role: 'region', popover: 'auto', 'data-toaster-position': 'custom', onKeyDown };
    const Test = () => {
      dispatchToast = useToastController(toasterId).dispatchToast;
      return <Toaster toasterId={toasterId} {...(rootProps as {})} />;
    };
    const { container } = render(<Test />);

    act(() => {
      dispatchToast('top toast', { toastId: 'top', position: 'top', timeout: -1 });
      dispatchToast('bottom toast', { toastId: 'bottom', position: 'bottom', timeout: -1 });
    });

    const positions = Array.from(container.querySelectorAll<HTMLElement>('[data-toaster-position]'));
    expect(positions.map(position => position.dataset.toasterPosition).sort()).toEqual(['bottom', 'top']);
    expect(positions.map(position => position.id).sort()).toEqual(['toaster-bottom', 'toaster-top']);
    for (const position of positions) {
      expect(position).toHaveAttribute('role', 'list');
      expect(position).toHaveAttribute('popover', 'manual');
    }

    fireEvent.keyDown(positions[0], { key: 'a' });
    expect(onKeyDown).toHaveBeenCalledTimes(1);
  });
});
