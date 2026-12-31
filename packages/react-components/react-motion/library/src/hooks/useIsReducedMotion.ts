'use client';

import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import { useEventCallback, useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import * as React from 'react';

const REDUCED_MEDIA_QUERY = 'screen and (prefers-reduced-motion: reduce)';

// TODO: find a better approach there as each hook creates a separate subscription

export function useIsReducedMotion(onChange?: (isReducedMotion: boolean) => void): () => boolean {
  const { targetDocument } = useFluent();
  const targetWindow: Window | null = targetDocument?.defaultView ?? null;

  const queryValue = React.useRef<boolean>(false);
  const hasInitialized = React.useRef<boolean>(false);
  const onChangeCallback = useEventCallback((matches: boolean) => {
    onChange?.(matches);
  });

  const isEnabled = React.useCallback(() => queryValue.current, []);

  useIsomorphicLayoutEffect(() => {
    const updateValue = (nextValue: boolean) => {
      const prevValue = queryValue.current;
      queryValue.current = nextValue;

      if (hasInitialized.current && prevValue !== nextValue) {
        onChangeCallback(nextValue);
      }
    };

    if (targetWindow === null || typeof targetWindow.matchMedia !== 'function') {
      updateValue(false);
      hasInitialized.current = true;
      return;
    }

    const queryMatch = targetWindow.matchMedia(REDUCED_MEDIA_QUERY);
    updateValue(queryMatch.matches);
    hasInitialized.current = true;

    const matchListener = (e: MediaQueryListEvent) => {
      updateValue(e.matches);
    };

    queryMatch.addEventListener('change', matchListener);

    return () => {
      queryMatch.removeEventListener('change', matchListener);
    };
  }, [onChangeCallback, targetWindow]);

  return isEnabled;
}
