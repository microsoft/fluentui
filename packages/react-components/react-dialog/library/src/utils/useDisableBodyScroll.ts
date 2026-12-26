'use client';

import * as React from 'react';
import { useFluent_unstable } from '@fluentui/react-shared-contexts';

import { useBodyNoScrollStyles, useHTMLNoScrollStyles } from './useDisableBodyScroll.styles';

/**
 * The dialogs that keep the scroll of a document disabled. Several modal dialogs can be open at the same time, and the
 * scroll has to stay disabled until the last one is closed.
 */
const scrollLocks = new WeakMap<Document, Set<object>>();

/**
 * A React *hook* that disables body scrolling through `overflowY: hidden` CSS property
 *
 * @internal
 */
export function useDisableBodyScroll(): {
  disableBodyScroll: () => void;
  enableBodyScroll: () => void;
} {
  const htmlNoScrollStyles = useHTMLNoScrollStyles();
  const bodyNoScrollStyles = useBodyNoScrollStyles();
  const { targetDocument } = useFluent_unstable();
  const [lock] = React.useState(() => ({}));

  const disableBodyScroll = React.useCallback(() => {
    if (!targetDocument) {
      return;
    }
    const locks = scrollLocks.get(targetDocument) ?? new Set<object>();
    if (locks.size === 0) {
      const isHorizontalScrollbarVisible =
        // When the window is a fractional height, `innerHeight` always rounds down but `clientHeight` rounds either up or down depending on the value.
        // To properly compare the body clientHeight to the window innerHeight, manually round down the fractional value to match innerHeight's calculation.
        Math.floor(targetDocument.body.getBoundingClientRect().height) > (targetDocument.defaultView?.innerHeight ?? 0);
      if (!isHorizontalScrollbarVisible) {
        return;
      }
    }
    locks.add(lock);
    scrollLocks.set(targetDocument, locks);
    targetDocument.documentElement.classList.add(htmlNoScrollStyles);
    targetDocument.body.classList.add(bodyNoScrollStyles);
    return;
  }, [targetDocument, htmlNoScrollStyles, bodyNoScrollStyles, lock]);

  const enableBodyScroll = React.useCallback(() => {
    if (!targetDocument) {
      return;
    }
    const locks = scrollLocks.get(targetDocument);
    if (!locks?.delete(lock) || locks.size > 0) {
      return;
    }
    targetDocument.documentElement.classList.remove(htmlNoScrollStyles);
    targetDocument.body.classList.remove(bodyNoScrollStyles);
  }, [targetDocument, htmlNoScrollStyles, bodyNoScrollStyles, lock]);

  return {
    disableBodyScroll,
    enableBodyScroll,
  };
}
