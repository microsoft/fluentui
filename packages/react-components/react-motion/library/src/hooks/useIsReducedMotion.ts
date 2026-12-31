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
  const handleOnChange = useEventCallback((isReducedMotion: boolean) => {
    onChange?.(isReducedMotion);
  });

  const isEnabled = React.useCallback(() => queryValue.current, []);

  useIsomorphicLayoutEffect(() => {
    if (targetWindow === null || typeof targetWindow.matchMedia !== 'function') {
      return;
    }

    const queryMatch = targetWindow.matchMedia(REDUCED_MEDIA_QUERY);
    queryValue.current = queryMatch.matches;

    const matchListener = (e: MediaQueryListEvent) => {
      queryValue.current = e.matches;
      handleOnChange(e.matches);
    };

    queryMatch.addEventListener('change', matchListener);

    return () => {
      queryMatch.removeEventListener('change', matchListener);
    };
  }, [handleOnChange, targetWindow]);

  return isEnabled;
}
