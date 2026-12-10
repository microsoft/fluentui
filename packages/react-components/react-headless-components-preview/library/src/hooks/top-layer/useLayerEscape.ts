'use client';

import * as React from 'react';
import { Escape } from '@fluentui/keyboard-keys';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import { useEventCallback, useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import { isEscapeForLayer, isInTopLayer } from './utils';
import type { UseLayerEscapeOptions } from './types';

/**
 * Whether the browser leaves Escape to the page. A `popover="hint"` reads back as `manual` where `hint` is unsupported.
 */
const needsEscapeHandling = (element: HTMLElement): boolean =>
  (element as HTMLElement & { popover?: string | null }).popover === 'manual';

type DocumentLayer = {
  ref: React.RefObject<HTMLElement | null>;
  onKeyDown: (event: KeyboardEvent) => void;
  /** Whether the layer already handled an Escape during this open, i.e. the consumer kept it open. */
  handled: boolean;
};

// Open `listen: 'document'` layers per document, oldest first; only the newest active one handles Escape.
const documentLayers = new WeakMap<Document, DocumentLayer[]>();

// A browser close leaves a controlled `open` true while the element is hidden. A layer that stayed open after handling
// an Escape no longer claims it, so a controlled layer kept open doesn't block Escape for the rest of the page.
const isActive = ({ ref, handled }: DocumentLayer): boolean => !handled && !!ref.current && isInTopLayer(ref.current);

const getDocumentLayers = (targetDocument: Document): DocumentLayer[] => {
  let layers = documentLayers.get(targetDocument);
  if (!layers) {
    layers = [];
    documentLayers.set(targetDocument, layers);
  }
  return layers;
};

/**
 * Closes a top-layer element on Escape where the browser doesn't, or reports every Escape with `when: 'always'`.
 * Handled Escapes are prevented after `onEscape`, so outer layers and the browser leave them alone. With `listen: 'layer'`
 * they are also stopped; a document capture listener only prevents them, as v9 Tooltip does, so it doesn't hide Escape
 * from the rest of the page. With `listen: 'document'`, a layer handles one Escape per open: once `onEscape` leaves it
 * open, later Escapes go to the page.
 */
export const useLayerEscape = (
  ref: React.RefObject<HTMLElement | null>,
  options: UseLayerEscapeOptions,
): { onKeyDown: (event: React.KeyboardEvent) => void } => {
  const { open, onEscape, when = 'manual', listen = 'layer' } = options;
  const { targetDocument } = useFluent();

  const handleEscape = (
    event: KeyboardEvent | React.KeyboardEvent,
    isForLayer: (element: HTMLElement) => boolean,
  ): boolean => {
    const element = ref.current;
    if (
      event.key !== Escape ||
      event.defaultPrevented ||
      !open ||
      !element ||
      (when !== 'always' && !needsEscapeHandling(element)) ||
      !isForLayer(element)
    ) {
      return false;
    }
    // Before `preventDefault()`, so `onEscape` can detect a veto.
    onEscape(event);
    event.preventDefault();
    if (listen === 'layer') {
      event.stopPropagation();
    }
    return true;
  };

  const onKeyDown = useEventCallback((event: React.KeyboardEvent) => {
    if (listen === 'layer') {
      handleEscape(event, element => isEscapeForLayer(element, event.nativeEvent));
    }
  });

  const onDocumentKeyDown = useEventCallback((event: KeyboardEvent) => {
    const layer = getDocumentLayers(event.currentTarget as Document)
      .filter(isActive)
      .pop();
    if (layer?.onKeyDown === onDocumentKeyDown && handleEscape(event, () => true)) {
      layer.handled = true;
    }
  });

  // The document of the element, or `targetDocument` until it mounts. Kept in state so the listener moves when the
  // element mounts or moves into another document (e.g. an iframe) after opening, but not on ordinary renders, which
  // would reorder the layers.
  const [listenDocument, setListenDocument] = React.useState(targetDocument);
  // Runs after every render to notice a late-mounted or moved element; the state only changes with the document.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useIsomorphicLayoutEffect(() => {
    const doc = ref.current?.ownerDocument ?? targetDocument;
    if (doc !== listenDocument) {
      setListenDocument(doc);
    }
  });

  useIsomorphicLayoutEffect(() => {
    if (!open || listen !== 'document' || !listenDocument) {
      return;
    }
    const layers = getDocumentLayers(listenDocument);
    const layer: DocumentLayer = { ref, onKeyDown: onDocumentKeyDown, handled: false };
    layers.push(layer);
    listenDocument.addEventListener('keydown', onDocumentKeyDown, { capture: true });
    return () => {
      layers.splice(layers.indexOf(layer), 1);
      listenDocument.removeEventListener('keydown', onDocumentKeyDown, { capture: true });
    };
  }, [ref, open, listen, onDocumentKeyDown, listenDocument]);

  return { onKeyDown };
};
