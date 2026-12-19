import { renderHook } from '@testing-library/react-hooks';
import { useTooltipTimeout } from './useTooltipTimeout';

describe('useTooltipTimeout', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('tells whether a timer is still to run', () => {
    const triggerRef = { current: document.createElement('button') };
    const { result } = renderHook(() => useTooltipTimeout(triggerRef));
    const [setTimer, clearTimer, isPending] = result.current;
    const callback = jest.fn();

    const first = setTimer(callback, 100);
    expect(isPending(first)).toBe(true);

    const second = setTimer(callback, 100);
    expect(isPending(first)).toBe(false);
    expect(isPending(second)).toBe(true);

    jest.advanceTimersByTime(100);
    expect(callback).toHaveBeenCalledTimes(1);
    expect(isPending(second)).toBe(false);

    const third = setTimer(callback, 100);
    clearTimer();
    expect(isPending(third)).toBe(false);
    expect(isPending(undefined)).toBe(false);
  });
});
