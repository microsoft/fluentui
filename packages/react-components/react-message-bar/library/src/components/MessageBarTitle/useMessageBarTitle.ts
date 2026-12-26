'use client';

import type * as React from 'react';
import { slot, useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import type { MessageBarTitleProps, MessageBarTitleState } from './MessageBarTitle.types';
import { useMessageBarContext } from '../../contexts/messageBarContext';

/**
 * Create the state required to render MessageBarTitle.
 *
 * The returned state can be modified with hooks such as useMessageBarTitleStyles_unstable,
 * before being passed to renderMessageBarTitle_unstable.
 *
 * @param props - props from this instance of MessageBarTitle
 * @param ref - reference to root HTMLElement of MessageBarTitle
 */
export const useMessageBarTitle_unstable = (
  props: MessageBarTitleProps,
  ref: React.Ref<HTMLElement>,
): MessageBarTitleState => {
  const { titleId, registerTitle } = useMessageBarContext();
  const { id = titleId } = props;

  // MessageBar points its aria-labelledby at this id
  useIsomorphicLayoutEffect(() => registerTitle?.(id), [id, registerTitle]);

  return {
    components: {
      root: 'span',
    },
    root: slot.always(
      {
        ref,
        ...props,
        id,
      },
      { elementType: 'span' },
    ),
  };
};
