import * as React from 'react';
import { render, screen } from '@testing-library/react';
import { DialogSurface } from './DialogSurface';
import { resetIdsForTests } from '@fluentui/react-utilities';
import { isConformant } from '../../testing/isConformant';
import type { DialogSurfaceProps } from './DialogSurface.types';
import { mockUseDialogContext } from '../../testing/mockUseDialogContext';

jest.mock('../../contexts/dialogContext.ts');

describe('DialogSurface', () => {
  const testid = 'test';
  beforeEach(() => {
    resetIdsForTests();
    mockUseDialogContext({ open: true });
  });

  isConformant<DialogSurfaceProps>({
    disabledTests: ['component-has-static-classnames-object'],
    Component: DialogSurface,
    displayName: 'DialogSurface',
    requiredProps: {
      'data-testid': testid,
    } as DialogSurfaceProps,
    getTargetElement: result => {
      return result.getByTestId(testid);
    },
  });

  // TODO add more tests here, and create visual regression tests in /apps/vr-tests

  it('renders a default state', () => {
    mockUseDialogContext({ open: true });
    const result = render(<DialogSurface>Default DialogSurface</DialogSurface>);
    expect(result.container).toMatchSnapshot();
  });
});

describe('DialogSurface DOM attributes', () => {
  it('does not render component props as DOM attributes', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    render(
      <DialogSurface backdrop={{ appearance: 'dimmed' }} backdropMotion={null} mountNode={null}>
        Surface
      </DialogSurface>,
    );

    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
    expect((screen.getByRole('dialog') as HTMLElement).getAttributeNames().sort()).toEqual([
      'aria-modal',
      'class',
      'role',
      'tabindex',
    ]);
  });
});

describe('DialogSurface backdropMotion compatibility', () => {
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
    resetIdsForTests();
    mockUseDialogContext({ open: true });
    animateSpy = jest.spyOn(HTMLElement.prototype, 'animate');
  });

  afterEach(() => {
    animateSpy.mockRestore();
  });

  afterAll(() => {
    HTMLElement.prototype.animate = originalAnimate;
  });

  it('maps deprecated outOpacity (including 0) to enter and exit opacity keyframes', () => {
    const { rerender } = render(
      <DialogSurface backdropMotion={{ outOpacity: 0 }} mountNode={null}>
        Surface
      </DialogSurface>,
    );

    expect(animateSpy).toHaveBeenCalledWith([{ opacity: 0 }, { opacity: 1 }], expect.any(Object));

    animateSpy.mockClear();
    mockUseDialogContext({ open: false });
    rerender(
      <DialogSurface backdropMotion={{ outOpacity: 0 }} mountNode={null}>
        Surface
      </DialogSurface>,
    );

    expect(animateSpy).toHaveBeenCalledWith([{ opacity: 1 }, { opacity: 0 }], expect.any(Object));
  });

  it('maps deprecated outOpacity to enter and exit opacity keyframes and respects fromOpacity/toOpacity precedence', () => {
    const { rerender } = render(
      <DialogSurface backdropMotion={{ outOpacity: 0.25, toOpacity: 0.1 }} mountNode={null}>
        Surface
      </DialogSurface>,
    );

    expect(animateSpy).toHaveBeenCalledWith([{ opacity: 0.25 }, { opacity: 1 }], expect.any(Object));

    animateSpy.mockClear();
    mockUseDialogContext({ open: false });
    rerender(
      <DialogSurface backdropMotion={{ outOpacity: 0.25, toOpacity: 0.1 }} mountNode={null}>
        Surface
      </DialogSurface>,
    );

    expect(animateSpy).toHaveBeenCalledWith([{ opacity: 1 }, { opacity: 0.1 }], expect.any(Object));
  });

  it('supports deprecated outOpacity through a backdropMotion render function', () => {
    render(
      <DialogSurface
        backdropMotion={{
          children: (Component, motionProps) => (
            // eslint-disable-next-line @typescript-eslint/no-deprecated
            <Component {...motionProps} outOpacity={0.3} />
          ),
        }}
        mountNode={null}
      >
        Surface
      </DialogSurface>,
    );

    expect(animateSpy).toHaveBeenCalledWith([{ opacity: 0.3 }, { opacity: 1 }], expect.any(Object));
  });
});
