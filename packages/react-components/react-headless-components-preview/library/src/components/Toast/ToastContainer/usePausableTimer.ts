'use client';

import * as React from 'react';
import { useFluent_unstable } from '@fluentui/react-shared-contexts';
import { useEventCallback } from '@fluentui/react-utilities';

export type UsePausableTimerOptions = {
  /**
   * Total timer duration in milliseconds. A negative value disables the timer.
   */
  timeout: number;
  /**
   * Whether the timer is currently counting down. Toggling preserves elapsed time.
   */
  running: boolean;
  /**
   * Called when the timer naturally elapses while running.
   */
  onTimeout: () => void;
  /**
   * Changing this value resets the timer, discarding elapsed time.
   */
  resetKey?: unknown;
};

type PausableTimer = Pick<Animation, 'play' | 'pause' | 'cancel'>;

/**
 * A pausable countdown timer backed by the Web Animations API.
 *
 * The native `Animation.pause()` / `Animation.play()` semantics preserve elapsed
 * time across pause/resume — equivalent to a CSS animation's `animation-play-state`,
 * but without any DOM node or stylesheet. This matches the original `react-toast`
 * `<Timer>` behavior, where hovering doesn't restart the countdown. Where the API is
 * unavailable (e.g. jsdom), a `setTimeout` countdown keeps the same semantics.
 */
export const usePausableTimer = ({ timeout, running, onTimeout, resetKey }: UsePausableTimerOptions): void => {
  const { targetDocument } = useFluent_unstable();
  const timerRef = React.useRef<PausableTimer | null>(null);
  const handleTimeout = useEventCallback(onTimeout);

  React.useEffect(() => {
    const win = targetDocument?.defaultView;
    if (timeout < 0 || !targetDocument || !win) {
      return;
    }

    let timer: PausableTimer;
    if (win.Animation && win.KeyframeEffect) {
      const animation = new win.Animation(new win.KeyframeEffect(null, null, timeout), targetDocument.timeline);
      animation.onfinish = handleTimeout;
      timer = animation;
    } else {
      timer = createTimeoutTimer(win, timeout, handleTimeout);
    }
    timerRef.current = timer;

    return () => {
      if ('onfinish' in timer) {
        (timer as Animation).onfinish = null;
      }
      timer.cancel();
      timerRef.current = null;
    };
  }, [timeout, targetDocument, handleTimeout, resetKey]);

  // Runs after the effect above whenever it creates a new timer, so a new timer starts in the current state.
  React.useEffect(() => {
    const timer = timerRef.current;
    if (!timer) {
      return;
    }
    if (running) {
      timer.play();
    } else {
      timer.pause();
    }
  }, [running, resetKey, timeout, targetDocument]);
};

/**
 * A `setTimeout` countdown that keeps the elapsed time across pause and resume, and fires once.
 */
const createTimeoutTimer = (win: Window, timeout: number, onTimeout: () => void): PausableTimer => {
  let remaining = timeout;
  let startedAt: number | null = null;
  let timeoutId: number | undefined;
  let done = false;

  const stop = () => {
    win.clearTimeout(timeoutId);
    timeoutId = undefined;
  };

  return {
    play: () => {
      if (done || startedAt !== null) {
        return;
      }
      startedAt = Date.now();
      timeoutId = win.setTimeout(() => {
        done = true;
        startedAt = null;
        onTimeout();
      }, remaining);
    },
    pause: () => {
      if (startedAt === null) {
        return;
      }
      stop();
      remaining = Math.max(0, remaining - (Date.now() - startedAt));
      startedAt = null;
    },
    cancel: () => {
      stop();
      done = true;
      startedAt = null;
    },
  };
};
