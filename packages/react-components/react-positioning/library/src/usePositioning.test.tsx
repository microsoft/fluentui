import { act, render } from '@testing-library/react';
import * as React from 'react';
import { usePositioning } from './usePositioning';
import { createPositionManager } from './createPositionManager';
import { POSITIONING_END_EVENT } from './constants';
import type {
  OnPositioningEndEvent,
  OnPositioningEndEventDetail,
  PositioningImperativeRef,
  PositioningProps,
} from './types';

// Isolate the hook's event subscription from layout measurements.
// The mock dispatches the positioning end event asynchronously (via microtask),
// matching the real implementation's debounce + computePosition promise chain.
jest.mock('./createPositionManager', () => ({
  createPositionManager: jest.fn(({ container }: { container: HTMLElement }) => {
    const dispatchEnd = () => {
      Promise.resolve().then(() => {
        container.dispatchEvent(
          new CustomEvent<OnPositioningEndEventDetail>(POSITIONING_END_EVENT, {
            detail: {
              placement: 'bottom',
              escaped: false,
              referenceHidden: false,
            },
          }),
        );
      });
    };

    dispatchEnd();

    return {
      updatePosition: dispatchEnd,
      dispose: jest.fn(),
    };
  }),
}));

const TestComponent: React.FC<{ onPositioningEnd?: PositioningProps['onPositioningEnd'] }> = ({ onPositioningEnd }) => {
  const { targetRef, containerRef } = usePositioning({ onPositioningEnd });

  return (
    <>
      <button ref={targetRef} data-testid="target">
        Target
      </button>
      <div ref={containerRef} data-testid="container">
        Container
      </div>
    </>
  );
};

describe('usePositioning', () => {
  const ImperativeFixture = ({
    positioningRef,
    arrowHeight,
  }: {
    positioningRef: React.Ref<PositioningImperativeRef>;
    arrowHeight?: number;
  }) => {
    const { targetRef, containerRef } = usePositioning({ positioningRef }, arrowHeight);
    return (
      <>
        <button ref={targetRef}>Target</button>
        <div ref={containerRef}>Container</div>
      </>
    );
  };

  it.each([undefined, 0, 8])(
    'preserves a target set synchronously by a callback ref with arrow height %s',
    async arrowHeight => {
      const target = document.body.appendChild(document.createElement('button'));
      const positioningRef = (handle: PositioningImperativeRef | null) => {
        handle?.setTarget(target);
        handle?.updatePosition();
      };
      const { unmount } = render(<ImperativeFixture positioningRef={positioningRef} arrowHeight={arrowHeight} />);

      await act(async () => {
        await new Promise(process.nextTick);
      });

      expect(createPositionManager).toHaveBeenLastCalledWith(expect.objectContaining({ target }));
      unmount();
      target.remove();
    },
  );

  it('detaches callback refs before replacement and on unmount in StrictMode', async () => {
    const events: string[] = [];
    const callback = (name: string) => (handle: PositioningImperativeRef | null) => {
      events.push(`${name}:${handle ? 'attach' : 'detach'}`);
      return handle && parseInt(React.version, 10) >= 19
        ? () => {
            events.push(`${name}:detach`);
          }
        : undefined;
    };
    const first = callback('first');
    const second = callback('second');
    const { rerender, unmount } = render(
      <React.StrictMode>
        <ImperativeFixture positioningRef={first} arrowHeight={8} />
      </React.StrictMode>,
    );
    rerender(
      <React.StrictMode>
        <ImperativeFixture positioningRef={second} />
      </React.StrictMode>,
    );
    unmount();
    await act(async () => {
      await new Promise(process.nextTick);
    });

    expect(events.slice(-3)).toEqual(['first:detach', 'second:attach', 'second:detach']);
    for (let index = 0; index < events.length; index += 2) {
      expect(events[index + 1]).toBe(events[index].replace(':attach', ':detach'));
    }
  });

  describe('onPositioningEnd', () => {
    it('calls onPositioningEnd with the positioning event', async () => {
      const onPositioningEnd = jest.fn();

      render(<TestComponent onPositioningEnd={onPositioningEnd} />);

      // Flush microtasks so the async dispatch fires
      await act(async () => {
        await new Promise(process.nextTick);
      });

      expect(onPositioningEnd).toHaveBeenCalled();

      const event: OnPositioningEndEvent = onPositioningEnd.mock.calls[0][0];

      expect(event).toBeInstanceOf(CustomEvent);
      expect(event.type).toBe(POSITIONING_END_EVENT);
      expect(event.detail.placement).toBe('bottom');
      expect(event.detail.escaped).toBe(false);
      expect(event.detail.referenceHidden).toBe(false);
    });

    it('works when onPositioningEnd is not provided', async () => {
      // Should not throw
      render(<TestComponent />);

      await act(async () => {
        await new Promise(process.nextTick);
      });
    });
  });
});
