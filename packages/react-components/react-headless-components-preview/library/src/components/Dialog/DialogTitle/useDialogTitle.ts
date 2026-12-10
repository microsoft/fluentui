'use client';

import type * as React from 'react';
import { slot, useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import { useDialogInternalContext } from '../dialogContext';
import type { DialogTitleProps, DialogTitleState } from './DialogTitle.types';

/**
 * Create the state required to render DialogTitle.
 *
 * Sets `id` to the dialog's generated title id so that `DialogSurface`
 * can reference it via `aria-labelledby` for accessible naming. A custom `id`
 * replaces it, and `DialogSurface` then references the custom `id`.
 *
 * @param props - props from this instance of DialogTitle
 * @param ref - reference to root HTMLHeadingElement of DialogTitle
 */
export const useDialogTitle = (props: DialogTitleProps, ref: React.Ref<HTMLHeadingElement>): DialogTitleState => {
  const { dialogTitleId, registerTitleId } = useDialogInternalContext();
  const id = props.id ?? dialogTitleId;

  // Lets DialogSurface point aria-labelledby at a custom id.
  useIsomorphicLayoutEffect(() => {
    if (registerTitleId && id && id !== dialogTitleId) {
      return registerTitleId(id);
    }
  }, [registerTitleId, id, dialogTitleId]);

  return {
    components: { root: 'h2' },
    root: slot.always(
      {
        ref,
        ...props,
        // Must match aria-labelledby in DialogSurface for accessible naming
        id,
      },
      { elementType: 'h2' },
    ),
  };
};
