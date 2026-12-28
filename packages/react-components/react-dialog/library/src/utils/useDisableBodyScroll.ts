'use client';

import * as React from 'react';
import { useFluent_unstable } from '@fluentui/react-shared-contexts';

import { useBodyNoScrollStyles, useHTMLNoScrollStyles } from './useDisableBodyScroll.styles';

/** How many open dialogs keep the scroll of a document disabled. The last one that closes enables it again. */
const lockCounts = new WeakMap<Document, number>();

/**
 * A React *hook* that disables body scrolling through `overflowY: hidden` CSS property
 *
 * @internal
 * @returns A function that disables the scroll. It returns the function that enables it again.
 */
export function useDisableBodyScroll(): () => (() => void) | undefined {
  const htmlNoScrollStyles = useHTMLNoScrollStyles();
  const bodyNoScrollStyles = useBodyNoScrollStyles();
  const { targetDocument } = useFluent_unstable();

  return React.useCallback(() => {
    if (!targetDocument) {
      return;
    }
    const lockCount = lockCounts.get(targetDocument) ?? 0;
    const isHorizontalScrollbarVisible =
      lockCount > 0 ||
      // When the window is a fractional height, `innerHeight` always rounds down but `clientHeight` rounds either up or down depending on the value.
      // To properly compare the body clientHeight to the window innerHeight, manually round down the fractional value to match innerHeight's calculation.
      Math.floor(targetDocument.body.getBoundingClientRect().height) > (targetDocument.defaultView?.innerHeight ?? 0);
    if (!isHorizontalScrollbarVisible) {
      return;
    }
    lockCounts.set(targetDocument, lockCount + 1);
    targetDocument.documentElement.classList.add(htmlNoScrollStyles);
    targetDocument.body.classList.add(bodyNoScrollStyles);

    return () => {
      const remaining = lockCounts.get(targetDocument)! - 1;
      lockCounts.set(targetDocument, remaining);
      if (remaining === 0) {
        targetDocument.documentElement.classList.remove(htmlNoScrollStyles);
        targetDocument.body.classList.remove(bodyNoScrollStyles);
      }
    };
  }, [targetDocument, htmlNoScrollStyles, bodyNoScrollStyles]);
}
