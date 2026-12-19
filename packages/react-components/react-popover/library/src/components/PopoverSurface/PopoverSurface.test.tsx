import { resetIdsForTests } from '@fluentui/react-utilities';
import { MotionRefForwarder, useMotionForwardedRef } from '@fluentui/react-motion';
import * as React from 'react';
import { PopoverSurface } from './PopoverSurface';
import { render, fireEvent } from '@testing-library/react';
import { renderHook } from '@testing-library/react-hooks';
import { isConformant } from '../../testing/isConformant';
import { mockPopoverContext } from '../../testing/mockUsePopoverContext';
import type { PopoverSurfaceProps } from './PopoverSurface.types';
import { usePopoverSurface_unstable } from './usePopoverSurface';

jest.mock('../../popoverContext');

describe('PopoverSurface', () => {
  // PopoverSurface is rendered by a Portal so won't be available in the rendered container
  const testid = 'component';
  // also include an aria-label to prevent warnings in debug mode
  const props = { 'data-testid': testid, 'aria-label': 'test' };

  isConformant({
    Component: PopoverSurface,
    displayName: 'PopoverSurface',
    requiredProps: props as PopoverSurfaceProps,
    getTargetElement: result => result.getByTestId(testid),
  });

  beforeEach(() => {
    resetIdsForTests();
    mockPopoverContext({});
  });

  /**
   * Note: see more visual regression tests for PopoverSurface in /apps/vr-tests.
   */
  it('renders a default state', () => {
    const { getByTestId } = render(<PopoverSurface {...props}>Default PopoverSurface</PopoverSurface>);
    expect(getByTestId(testid)).toMatchSnapshot();
  });

  it.each([
    ['onMouseEnter', fireEvent.mouseEnter],
    ['onMouseLeave', fireEvent.mouseLeave],
    ['onKeyDown', fireEvent.keyDown],
  ])('should keep the original %s handler', (handler, triggerEvent) => {
    // Arrange
    const spy = jest.fn();
    const { getByTestId } = render(
      <PopoverSurface {...props} {...{ [handler]: spy }}>
        Content
      </PopoverSurface>,
    );

    // Act
    triggerEvent(getByTestId(testid));

    // Assert
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('should set aria-modal true if focus trap is active', () => {
    // Arrange
    mockPopoverContext({ trapFocus: true });
    const { getByTestId } = render(<PopoverSurface {...props}>Content</PopoverSurface>);

    // Assert
    expect(getByTestId(testid).getAttribute('aria-modal')).toEqual('true');
  });

  it('should set role dialog if focus trap is active', () => {
    // Arrange
    mockPopoverContext({ trapFocus: true });
    const { queryByRole } = render(<PopoverSurface {...props}>Content</PopoverSurface>);

    // Assert
    expect(queryByRole('dialog')).not.toBeNull();
  });

  it('should set role group if focus trap is not active', () => {
    // Arrange
    mockPopoverContext({ trapFocus: false });
    const { getByTestId } = render(<PopoverSurface {...props}>Content</PopoverSurface>);

    // Assert
    expect(getByTestId(testid)).not.toBeNull();
  });

  it('forwards React native props to the root slot', () => {
    const html = { __html: 'Details' };
    const { result } = renderHook(() =>
      usePopoverSurface_unstable({ dangerouslySetInnerHTML: html, suppressHydrationWarning: true }, null),
    );

    expect(result.current.root.dangerouslySetInnerHTML).toBe(html);
    expect(result.current.root.suppressHydrationWarning).toBe(true);
  });

  it('renders dangerouslySetInnerHTML content when no children or arrow are provided', () => {
    const { getByTestId } = render(
      <PopoverSurface {...props} dangerouslySetInnerHTML={{ __html: '<b>Details</b>' }} />,
    );

    expect(getByTestId(testid).textContent).toBe('Details');
    expect(getByTestId(testid).querySelector('b')).not.toBeNull();
  });

  it('renders children together with the arrow', () => {
    mockPopoverContext({ withArrow: true });
    const { getByTestId } = render(<PopoverSurface {...props}>Content</PopoverSurface>);

    const surface = getByTestId(testid);
    expect(surface.textContent).toBe('Content');
    expect(surface.firstElementChild).not.toBeNull();
  });

  it('does not leak MotionRefForwarder context to nested children', () => {
    const surfaceMotionRef = React.createRef<HTMLDivElement>();
    let childForwardedRef: React.Ref<HTMLElement> | undefined;

    const NestedChild: React.FC = () => {
      childForwardedRef = useMotionForwardedRef();
      return <div data-testid="nested-child" ref={childForwardedRef as React.Ref<HTMLDivElement>} />;
    };

    const { getByTestId } = render(
      <MotionRefForwarder ref={surfaceMotionRef}>
        <PopoverSurface {...props}>
          <NestedChild />
        </PopoverSurface>
      </MotionRefForwarder>,
    );

    expect(surfaceMotionRef.current).toBe(getByTestId(testid));
    expect(childForwardedRef).toBeUndefined();
  });
});
