'use client';

import * as React from 'react';
import { useEventCallback, useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import { useFluent_unstable } from '@fluentui/react-shared-contexts';
import { getWindow } from '../../utilities/getWindow';
import type { LineChartMotionOptions, LineChartPlotContext } from './LineChart.types';
import { advanceLineChartMotion } from './lineChartMotion';
import type { LineChartMotionState } from './lineChartMotion';

export { getLineChartMotionStage, getLineChartSeriesPresentation } from './lineChartMotion';

/** One chart-local clock drives geometry and every native/extension appearance stage. */
export function useLineChartSceneMotion(
  target: LineChartPlotContext,
  motion: LineChartMotionOptions | undefined,
  hostRef?: React.RefObject<HTMLElement | null>,
): LineChartPlotContext {
  const { targetDocument } = useFluent_unstable();
  // eslint-disable-next-line @nx/workspace-no-restricted-globals
  const globalDocument = typeof document === 'object' ? document : undefined;
  const explicitTargetWindow =
    targetDocument && targetDocument !== globalDocument ? targetDocument.defaultView ?? undefined : undefined;
  // Wait until layout effect confirms the actual mounted host document (popup/iframe vs main window) before
  // reading matchMedia or scheduling RAF so an opener's prefers-reduced-motion never cancels popup entrance motion.
  const [ownerWindow, setOwnerWindow] = React.useState<Window | undefined>(() => explicitTargetWindow);
  useIsomorphicLayoutEffect(() => {
    const hostDoc = hostRef?.current?.ownerDocument;
    const resolved =
      explicitTargetWindow ?? hostDoc?.defaultView ?? targetDocument?.defaultView ?? getWindow() ?? undefined;
    setOwnerWindow(previous => (previous === resolved ? previous : resolved));
  });
  const chartWindow = explicitTargetWindow ?? ownerWindow;
  const media = React.useMemo(() => chartWindow?.matchMedia?.('(prefers-reduced-motion: reduce)'), [chartWindow]);
  // Initialize to false on initial render so SSR and initial hydration match; layout effect syncs OS preference
  // before paint, and subsequent media switches read the new media immediately without carrying stale reduced state.
  const [trackedMedia, setTrackedMedia] = React.useState<{
    hydrated: boolean;
    media: MediaQueryList | undefined;
    matches: boolean;
  }>(() => ({ hydrated: false, media: undefined, matches: false }));
  const effectiveOsReducedMotion = !trackedMedia.hydrated
    ? false
    : trackedMedia.media === media
    ? trackedMedia.matches
    : Boolean(media?.matches);
  const [state, setState] = React.useState<LineChartMotionState>(() =>
    advanceLineChartMotion(undefined, target, motion, 0, false),
  );
  // Derive changed inputs before paint, without publishing render-time ref mutations.
  const next = advanceLineChartMotion(state, target, motion, state.plot.frameTimeMs, effectiveOsReducedMotion);
  if (next !== state) {
    setState(next);
  }
  const advanceClock = useEventCallback((elapsed: number) => {
    setState(previous =>
      advanceLineChartMotion(previous, target, motion, previous.plot.frameTimeMs + elapsed, effectiveOsReducedMotion),
    );
  });

  useIsomorphicLayoutEffect(() => {
    if (!media) {
      setTrackedMedia(previous =>
        previous.hydrated && previous.media === undefined && !previous.matches
          ? previous
          : { hydrated: true, media: undefined, matches: false },
      );
      return;
    }
    const onChange = (event: MediaQueryListEvent): void =>
      setTrackedMedia({ hydrated: true, media, matches: event.matches });
    // Match the native Fluent motion subscription and close the render/commit race.
    setTrackedMedia(previous =>
      previous.hydrated && previous.media === media && previous.matches === media.matches
        ? previous
        : { hydrated: true, media, matches: media.matches },
    );
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [media]);

  useIsomorphicLayoutEffect(() => {
    if (!next.active || !chartWindow) {
      return;
    }
    let disposed = false;
    let previousTime = chartWindow.performance.now();
    let frame: number;
    const onFrame = (timestamp: number): void => {
      if (disposed) {
        return;
      }
      const elapsed = Math.max(0, timestamp - previousTime);
      previousTime = timestamp;
      advanceClock(elapsed);
      frame = chartWindow.requestAnimationFrame(onFrame);
    };
    frame = chartWindow.requestAnimationFrame(onFrame);
    return () => {
      disposed = true;
      chartWindow.cancelAnimationFrame(frame);
    };
  }, [chartWindow, next.active, advanceClock]);

  return next.plot;
}
