import * as React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { MotionRefForwarder, useMotionForwardedRef } from '@fluentui/react-motion';
import { MenuPopover } from './MenuPopover';
import { isConformant } from '../../testing/isConformant';
import type { MenuPopoverProps } from './MenuPopover.types';

describe('MenuPopover', () => {
  const testid = 'test';

  isConformant({
    Component: MenuPopover,
    displayName: 'MenuPopover',
    requiredProps: { 'data-testid': testid } as MenuPopoverProps,
    getTargetElement: result => result.getByTestId(testid),
  });

  it('renders a default state', () => {
    const { container } = render(<MenuPopover>Children</MenuPopover>);

    expect(container).toMatchSnapshot();
  });

  it.each([
    ['onMouseEnter', fireEvent.mouseEnter],
    ['onMouseLeave', fireEvent.mouseLeave],
    ['onBlur', fireEvent.blur],
    ['onKeyDown', fireEvent.keyDown],
  ])('should pass original %s handler to menu popup', (handler, trigger) => {
    // Arrange
    const spy = jest.fn();
    const props = { [handler]: spy };
    const { getByTestId } = render(
      <MenuPopover data-testid={testid} {...props}>
        Children
      </MenuPopover>,
    );

    // Act
    trigger(getByTestId(testid));

    // Assert
    expect(spy).toHaveBeenCalledTimes(1);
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
        <MenuPopover data-testid={testid}>
          <NestedChild />
        </MenuPopover>
      </MotionRefForwarder>,
    );

    expect(surfaceMotionRef.current).toBe(getByTestId(testid));
    expect(childForwardedRef).toBeUndefined();
  });
});
