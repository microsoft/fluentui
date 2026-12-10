import * as React from 'react';
import { act, renderHook } from '@testing-library/react-hooks';
import { Provider_unstable as Provider } from '@fluentui/react-shared-contexts';
import type { UsePausableTimerOptions } from './usePausableTimer';
import { usePausableTimer } from './usePausableTimer';

// jsdom has no Web Animations API, so these cover the `setTimeout` fallback.
describe('usePausableTimer', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  const renderTimer = (initialProps: UsePausableTimerOptions) =>
    renderHook((props: UsePausableTimerOptions) => usePausableTimer(props), { initialProps });

  it('fires once after the timeout while running', () => {
    const onTimeout = jest.fn();
    renderTimer({ timeout: 1000, running: true, onTimeout });

    act(() => jest.advanceTimersByTime(999));
    expect(onTimeout).not.toHaveBeenCalled();

    act(() => jest.advanceTimersByTime(1));
    expect(onTimeout).toHaveBeenCalledTimes(1);

    act(() => jest.advanceTimersByTime(5000));
    expect(onTimeout).toHaveBeenCalledTimes(1);
  });

  it('keeps the elapsed time across pause and resume', () => {
    const onTimeout = jest.fn();
    const { rerender } = renderTimer({ timeout: 1000, running: true, onTimeout });

    act(() => jest.advanceTimersByTime(600));
    rerender({ timeout: 1000, running: false, onTimeout });
    act(() => jest.advanceTimersByTime(5000));
    expect(onTimeout).not.toHaveBeenCalled();

    rerender({ timeout: 1000, running: true, onTimeout });
    act(() => jest.advanceTimersByTime(399));
    expect(onTimeout).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(1));
    expect(onTimeout).toHaveBeenCalledTimes(1);
  });

  it('restarts and keeps running when the timeout changes', () => {
    const onTimeout = jest.fn();
    const { rerender } = renderTimer({ timeout: 1000, running: true, onTimeout });

    act(() => jest.advanceTimersByTime(900));
    rerender({ timeout: 2000, running: true, onTimeout });

    act(() => jest.advanceTimersByTime(1999));
    expect(onTimeout).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(1));
    expect(onTimeout).toHaveBeenCalledTimes(1);
  });

  it('restarts and stays paused when the timeout changes while paused', () => {
    const onTimeout = jest.fn();
    const { rerender } = renderTimer({ timeout: 1000, running: true, onTimeout });

    act(() => jest.advanceTimersByTime(600));
    rerender({ timeout: 1000, running: false, onTimeout });
    rerender({ timeout: 2000, running: false, onTimeout });
    act(() => jest.advanceTimersByTime(5000));
    expect(onTimeout).not.toHaveBeenCalled();

    rerender({ timeout: 2000, running: true, onTimeout });
    act(() => jest.advanceTimersByTime(1999));
    expect(onTimeout).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(1));
    expect(onTimeout).toHaveBeenCalledTimes(1);
  });

  it('moves a running timer to a new target document', () => {
    const createDocument = () => {
      const defaultView = {
        setTimeout: jest.fn((callback: () => void, ms: number) => setTimeout(callback, ms)),
        clearTimeout: jest.fn((id: number) => clearTimeout(id)),
      };
      return { defaultView } as unknown as Document & { defaultView: typeof defaultView };
    };
    const firstDocument = createDocument();
    const secondDocument = createDocument();
    let targetDocument = firstDocument;
    const onTimeout = jest.fn();
    const { rerender } = renderHook(usePausableTimer, {
      initialProps: { timeout: 1000, running: true, onTimeout },
      wrapper: ({ children }: React.PropsWithChildren<UsePausableTimerOptions>) =>
        React.createElement(Provider, { value: { dir: 'ltr', targetDocument } }, children),
    });
    expect(firstDocument.defaultView.setTimeout).toHaveBeenCalledTimes(1);

    act(() => jest.advanceTimersByTime(600));
    targetDocument = secondDocument;
    rerender({ timeout: 1000, running: true, onTimeout });
    expect(firstDocument.defaultView.clearTimeout).toHaveBeenCalled();
    expect(secondDocument.defaultView.setTimeout).toHaveBeenCalledTimes(1);

    act(() => jest.advanceTimersByTime(400));
    expect(onTimeout).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(600));
    expect(onTimeout).toHaveBeenCalledTimes(1);
  });

  it('does not start a disabled timer', () => {
    const onTimeout = jest.fn();
    renderTimer({ timeout: -1, running: true, onTimeout });

    act(() => jest.advanceTimersByTime(10000));
    expect(onTimeout).not.toHaveBeenCalled();
  });
});
