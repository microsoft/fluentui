'use client';

import * as React from 'react';
import { useEventCallback, useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import { getOwnCarouselAction } from './carouselControls';

type Environment = {
  visible: boolean;
  documentVisible: boolean;
  /** The window of the document that actually contains the carousel. */
  getWindow: () => Window | undefined;
};

export function useCarouselEnvironment(
  targetDocument: Document | undefined,
  rootRef: React.RefObject<HTMLDivElement | null>,
  enabled: boolean,
): Environment {
  const [visible, setVisible] = React.useState(false);
  const [documentVisible, setDocumentVisible] = React.useState(true);
  const getWindow = useEventCallback(
    () => (rootRef.current?.ownerDocument ?? targetDocument)?.defaultView ?? undefined,
  );

  useIsomorphicLayoutEffect(() => {
    // The document that actually contains the carousel, e.g. when it is rendered into another window or an iframe
    const doc = rootRef.current?.ownerDocument ?? targetDocument;
    const updateVisibility = () => {
      setDocumentVisible(!doc?.hidden);
    };
    updateVisibility();
    doc?.addEventListener('visibilitychange', updateVisibility);
    return () => {
      doc?.removeEventListener('visibilitychange', updateVisibility);
    };
  }, [targetDocument, rootRef]);

  React.useEffect(() => {
    if (!enabled) {
      return;
    }
    const Observer = (rootRef.current?.ownerDocument ?? targetDocument)?.defaultView?.IntersectionObserver;
    if (!Observer || !rootRef.current) {
      setVisible(true);
      return;
    }
    setVisible(false);
    const root = rootRef.current;
    const observer = new Observer(entries => {
      for (let i = entries.length - 1; i >= 0; --i) {
        if (entries[i].target === root) {
          setVisible(entries[i].isIntersecting);
          break;
        }
      }
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, [enabled, targetDocument, rootRef]);

  return { visible, documentVisible, getWindow };
}

const isOwnPlayback = (owner: object, target: EventTarget): boolean =>
  getOwnCarouselAction(owner, target as Node) === 'autoplay';

export function useCarouselRotation(
  enabled: boolean,
  interval: number,
  index: number,
  busy: boolean,
  /** The selection is the last group of a non-circular collection. */
  atEnd: boolean,
  advance: () => void,
  environment: Environment,
  /** Identifies this carousel's own playback control (see `useCarouselControlRef`); a nested carousel's is content. */
  owner: object,
): {
  playing: boolean;
  stop: () => void;
  play: () => void;
  onPointerOver: React.PointerEventHandler<HTMLDivElement>;
  onPointerLeave: React.PointerEventHandler<HTMLDivElement>;
  interrupt: (event: React.SyntheticEvent<HTMLDivElement>) => void;
} {
  const { visible, documentVisible, getWindow } = environment;
  const [playing, setPlaying] = React.useState(false);
  const [hovered, setHovered] = React.useState(false);
  // Counts fired timers so the next one is armed even when a controlled owner declines the request.
  const [tick, setTick] = React.useState(0);
  const stop = useEventCallback(() => setPlaying(false));
  useIsomorphicLayoutEffect(() => {
    if (!enabled) {
      stop();
    }
  }, [enabled, stop]);
  // Stop when the selection arrives at the last group (not when it is merely requested, which an owner may decline).
  // Leaving it, as Play does by restarting from the first group, never stops playback.
  const wasAtEnd = React.useRef(atEnd);
  useIsomorphicLayoutEffect(() => {
    if (atEnd && !wasAtEnd.current) {
      stop();
    }
    wasAtEnd.current = atEnd;
  }, [atEnd, stop]);
  React.useEffect(() => {
    // Timers run on the window that contains the carousel, so they are throttled and torn down along with it.
    const win = getWindow();
    if (!enabled || !playing || busy || hovered || !visible || !documentVisible || !win) {
      return;
    }
    const timer = win.setTimeout(() => {
      advance();
      setTick(current => current + 1);
    }, interval);
    return () => win.clearTimeout(timer);
  }, [enabled, playing, busy, hovered, visible, documentVisible, interval, index, tick, advance, getWindow]);

  return {
    playing: enabled && playing,
    stop,
    play: useEventCallback(() => {
      if (enabled) {
        setPlaying(true);
      }
    }),
    // Pointing at the playback control neither starts nor ends a suspension: rotation started there runs,
    // but moving from a slide onto Pause keeps it suspended until the pointer leaves the carousel.
    // A nested carousel's playback control is content of this one.
    // Only a mouse hovers: touch and pen report pointerover on contact, and a swipe that is taken over by scrolling
    // could otherwise suspend rotation while the carousel still reports that it is playing.
    onPointerOver: useEventCallback((event: React.PointerEvent<HTMLDivElement>) => {
      if (event.pointerType === 'mouse' && !isOwnPlayback(owner, event.target)) {
        setHovered(true);
      }
    }),
    // A touch or pen leaving must not end the suspension of a mouse that still hovers the carousel. A cancelled
    // mouse pointer is followed by pointerleave, so it is handled here as well.
    onPointerLeave: useEventCallback((event: React.PointerEvent<HTMLDivElement>) => {
      if (event.pointerType === 'mouse') {
        setHovered(false);
      }
    }),
    interrupt: useEventCallback((event: React.SyntheticEvent<HTMLDivElement>) => {
      if (!isOwnPlayback(owner, event.target)) {
        stop();
      }
    }),
  };
}
