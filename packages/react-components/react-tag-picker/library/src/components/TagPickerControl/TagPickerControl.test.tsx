import * as React from 'react';
import { render } from '@testing-library/react';
import { isConformant } from '../../testing/isConformant';
import { TagPickerControl } from './TagPickerControl';
import { tagPickerControlAsideWidthToken } from './useTagPickerControlStyles.styles';
import type { ForwardRefComponent } from '@fluentui/react-utilities';
import type { TagPickerControlBaseProps } from './TagPickerControl.types';
import { useTagPickerControlBase_unstable } from './useTagPickerControl';
import { renderTagPickerControl_unstable } from './renderTagPickerControl';

const BaseControl: ForwardRefComponent<TagPickerControlBaseProps> = React.forwardRef((props, ref) =>
  renderTagPickerControl_unstable(useTagPickerControlBase_unstable(props, ref)),
);

/**
 * Collects animation frames instead of running them and makes ResizeObserver report a size as soon as an element is
 * observed, i.e. during the React commit and before passive effects run.
 */
const mockAsideMeasurement = (width: number) => {
  const frames = new Map<number, FrameRequestCallback>();
  const construct = jest.fn();
  const observe = jest.fn();
  const disconnect = jest.fn();
  let nextFrameId = 1;
  const originalResizeObserver = window.ResizeObserver;

  jest.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => {
    frames.set(nextFrameId, callback);
    return nextFrameId++;
  });
  jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(id => {
    frames.delete(id);
  });
  window.ResizeObserver = class {
    constructor(private callback: ResizeObserverCallback) {
      construct();
    }
    public observe(target: Element) {
      observe(target);
      this.callback([{ contentRect: { width } } as ResizeObserverEntry], this as unknown as ResizeObserver);
    }
    public unobserve() {
      /* noop */
    }
    public disconnect() {
      disconnect();
    }
  } as unknown as typeof ResizeObserver;

  return {
    frames,
    construct,
    observe,
    disconnect,
    restore: () => {
      window.ResizeObserver = originalResizeObserver;
      jest.restoreAllMocks();
    },
  };
};

describe('TagPickerControl', () => {
  isConformant({
    Component: TagPickerControl,
    displayName: 'TagPickerControl',
    requiredProps: {
      secondaryAction: 'secondary action',
    },
  });

  it('renders a default state', () => {
    const result = render(<TagPickerControl>Default PickerControl</TagPickerControl>);
    expect(result.container).toMatchSnapshot();
  });

  it('applies an aside width measured before effects run', () => {
    const { frames, construct, observe, disconnect, restore } = mockAsideMeasurement(24);

    try {
      const { container, getByText, unmount } = render(<TagPickerControl secondaryAction="secondary action" />);
      expect(construct).toHaveBeenCalledTimes(1);
      expect(observe).toHaveBeenCalledWith(getByText('secondary action').parentElement);
      frames.forEach(callback => callback(0));

      expect((container.firstChild as HTMLElement).style.getPropertyValue(tagPickerControlAsideWidthToken)).toBe(
        '24px',
      );
      unmount();
      expect(disconnect).toHaveBeenCalledTimes(1);
    } finally {
      restore();
    }
  });

  it('does not observe or write an aside width when rendering the base hook with attached refs', () => {
    const { frames, construct, observe, restore } = mockAsideMeasurement(24);
    const setProperty = jest.spyOn(CSSStyleDeclaration.prototype, 'setProperty');
    const rootRef = React.createRef<HTMLDivElement>();

    try {
      const { container, getByText, unmount } = render(
        <BaseControl ref={rootRef} secondaryAction="secondary action" />,
      );
      expect(rootRef.current).toBe(container.firstChild);
      expect(getByText('secondary action').parentElement?.parentElement).toBe(rootRef.current);
      frames.forEach(callback => callback(0));

      expect(construct).not.toHaveBeenCalled();
      expect(observe).not.toHaveBeenCalled();
      expect(frames.size).toBe(0);
      expect(setProperty).not.toHaveBeenCalledWith(tagPickerControlAsideWidthToken, expect.anything());
      expect(rootRef.current?.style.getPropertyValue(tagPickerControlAsideWidthToken)).toBe('');
      unmount();
    } finally {
      restore();
    }
  });

  it('cancels a pending aside width update on unmount', () => {
    const { frames, restore } = mockAsideMeasurement(24);

    try {
      const { unmount } = render(<TagPickerControl secondaryAction="secondary action" />);
      expect(frames.size).toBe(1);

      unmount();
      expect(frames.size).toBe(0);
    } finally {
      restore();
    }
  });
});
