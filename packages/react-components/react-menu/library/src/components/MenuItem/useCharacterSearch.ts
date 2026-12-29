'use client';

import type * as React from 'react';
import { useMenuListContext_unstable } from '../../contexts/menuListContext';
import type { MenuItemState } from '../../components/index';
import type { ARIAButtonElementIntersection } from '@fluentui/react-aria';

export const useCharacterSearch = (state: MenuItemState, ref: React.RefObject<HTMLElement | null>): MenuItemState => {
  const setFocusByFirstCharacter = useMenuListContext_unstable(context => context.setFocusByFirstCharacter);

  const { onKeyDown: originalOnKeyDown } = state.root;

  // eslint-disable-next-line react-hooks/immutability
  state.root.onKeyDown = (e: React.KeyboardEvent<ARIAButtonElementIntersection>) => {
    originalOnKeyDown?.(e);

    if (e.key?.length > 1) {
      return;
    }

    // A letter with a modifier is a shortcut, unless the modifier is there to type it: AltGr on Windows can arrive as
    // Ctrl and Alt, and Option on macOS types letters like "ł"
    const isShortcut = e.metaKey || (e.ctrlKey && !e.altKey) || (e.altKey && /^[a-z0-9]$/i.test(e.key));
    if (isShortcut) {
      return;
    }

    if (ref.current) {
      setFocusByFirstCharacter?.(e, ref.current);
    }
  };

  return state;
};
