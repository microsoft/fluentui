import * as React from 'react';
import { render } from '@testing-library/react';
import { renderHook } from '@testing-library/react-hooks';
import { InlineDrawer } from './InlineDrawer';
import { isConformant } from '../../testing/isConformant';
import type { InlineDrawerProps } from './InlineDrawer.types';
import { useInlineDrawer_unstable, useInlineDrawerBase_unstable } from './useInlineDrawer';

describe('InlineDrawer', () => {
  isConformant<InlineDrawerProps>({
    Component: InlineDrawer,
    displayName: 'InlineDrawer',
    requiredProps: {
      open: true,
    },
    // Disabled as this component returns null when not open by default
    disabledTests: ['make-styles-overrides-win'],
  });

  it('renders a default state', () => {
    const result = render(<InlineDrawer>Default Drawer</InlineDrawer>);
    expect(result.container).toMatchInlineSnapshot(`<div />`);
  });

  it('renders an closed inline drawer', () => {
    const result = render(<InlineDrawer>Default Drawer</InlineDrawer>);
    expect(result.container).toMatchInlineSnapshot(`<div />`);
  });

  it('renders an open inline drawer', () => {
    const result = render(<InlineDrawer open>Default Drawer</InlineDrawer>);
    expect(result.container).toMatchInlineSnapshot(`
      <div>
        <div
          class="fui-InlineDrawer"
        >
          Default Drawer
        </div>
      </div>
    `);
  });

  it('keeps size in state for styled drawer styles and motion', () => {
    const ref = React.createRef<HTMLDivElement>();
    const { result } = renderHook(() => useInlineDrawer_unstable({ open: true, size: 'large' }, ref));

    expect(result.current.size).toBe('large');
  });
});

describe('InlineDrawer motion', () => {
  it('follows open when surfaceMotion is null', () => {
    const Example = ({ open }: { open: boolean }) => (
      <InlineDrawer open={open} surfaceMotion={null} unmountOnClose={false}>
        Drawer
      </InlineDrawer>
    );
    const { getByText, rerender } = render(<Example open={false} />);
    expect(getComputedStyle(getByText('Drawer')).width).toBe('0px');

    rerender(<Example open />);
    expect(getComputedStyle(getByText('Drawer')).width).not.toBe('0px');

    rerender(<Example open={false} />);
    expect(getComputedStyle(getByText('Drawer')).width).toBe('0px');
  });

  it('collapses a closed drawer when surfaceMotion has its own callbacks', () => {
    const onMotionStart = jest.fn();
    const onMotionFinish = jest.fn();
    const Example = ({ open }: { open: boolean }) => (
      <InlineDrawer open={open} surfaceMotion={{ onMotionStart, onMotionFinish }} unmountOnClose={false}>
        Drawer
      </InlineDrawer>
    );
    const { getByText, rerender } = render(<Example open />);

    rerender(<Example open={false} />);

    expect(onMotionStart).toHaveBeenLastCalledWith(null, { direction: 'exit' });
    expect(onMotionFinish).toHaveBeenLastCalledWith(null, { direction: 'exit' });
    expect(getComputedStyle(getByText('Drawer')).width).toBe('0px');
  });

  it('gets its width when it starts to open with its own onMotionStart', () => {
    // An animation that does not finish, so that only the start of the motion can give the drawer its width
    const animate = HTMLElement.prototype.animate;
    HTMLElement.prototype.animate = jest.fn().mockReturnValue({ persist: jest.fn(), cancel: jest.fn() });
    const onMotionStart = jest.fn();
    const Example = ({ open }: { open: boolean }) => (
      <InlineDrawer open={open} surfaceMotion={{ onMotionStart }}>
        Drawer
      </InlineDrawer>
    );
    try {
      const { getByText, rerender } = render(<Example open={false} />);

      rerender(<Example open />);

      expect(onMotionStart).toHaveBeenCalledWith(null, { direction: 'enter' });
      expect(getComputedStyle(getByText('Drawer')).width).not.toBe('0px');
    } finally {
      HTMLElement.prototype.animate = animate;
    }
  });

  it('stays open when surfaceMotion changes from null to the default motion', () => {
    const Example = ({ open, noMotion }: { open: boolean; noMotion: boolean }) => (
      <InlineDrawer open={open} unmountOnClose={false} {...(noMotion && { surfaceMotion: null })}>
        Drawer
      </InlineDrawer>
    );
    const { getByText, rerender } = render(<Example open={false} noMotion />);

    rerender(<Example open noMotion />);
    rerender(<Example open noMotion={false} />);

    expect(getComputedStyle(getByText('Drawer')).width).not.toBe('0px');
  });
});

describe('InlineDrawer DOM attributes', () => {
  it('does not render component props as DOM attributes', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { container } = render(
      <InlineDrawer open position="end" separator size="large" unmountOnClose={false}>
        Drawer
      </InlineDrawer>,
    );

    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
    expect((container.firstElementChild as HTMLElement).getAttributeNames().sort()).toEqual(['class']);
  });

  it('does not forward drawer props from the base hook to the root slot', () => {
    const { result } = renderHook(() =>
      useInlineDrawerBase_unstable({ open: true, position: 'end', unmountOnClose: false }, React.createRef()),
    );

    expect(result.current.root).not.toHaveProperty('open');
    expect(result.current.root).not.toHaveProperty('position');
    expect(result.current.root).not.toHaveProperty('unmountOnClose');
  });
});
