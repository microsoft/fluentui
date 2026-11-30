'use client';

import { clsx } from 'clsx';
import type { SlotClassNames } from '@fluentui/react-utilities';
import styles from './Tab.module.css';
import type { TabSlots, TabState } from './Tab.types';
import { useTabAnimatedIndicatorStyles_unstable } from './useTabAnimatedIndicator.styles.css';

export const tabClassNames: SlotClassNames<TabSlots> = {
  root: 'fui-Tab',
  icon: 'fui-Tab__icon',
  content: 'fui-Tab__content',
};

export const tabReservedSpaceClassNames = {
  content: 'fui-Tab__content--reserved-space',
};

const getLayoutClasses = (state: TabState) => {
  const { size, vertical } = state;

  // Orthogonal size and orientation classes — CSS compound selectors handle all combinations:
  // padding, pending/active indicator positions, icon size, content size, circular padding.
  return [
    vertical ? styles.vertical : styles.horizontal,
    size === 'small' ? styles.small : size === 'large' ? styles.large : undefined,
  ];
};

const isCircularAppearance = (state: TabState) =>
  state.appearance === 'subtle-circular' || state.appearance === 'filled-circular';

/**
 * Applies the root class and the pending/active selection indicator styles to the Tab root.
 */
export const useTabIndicatorStyles_unstable = (state: TabState): TabState => {
  const { disabled, selected } = state;

  // eslint-disable-next-line react-hooks/immutability
  state.root.className = clsx(
    tabClassNames.root,
    styles.root,
    ...getLayoutClasses(state),
    !isCircularAppearance(state) && [
      styles.pendingBase,
      disabled && styles.pendingDisabled,
      selected && styles.activeBase,
      selected && !disabled && styles.activeSelected,
      selected && disabled && styles.activeDisabled,
    ],
    state.root.className,
  );

  useTabAnimatedIndicatorStyles_unstable(state);

  return state;
};

/**
 * Applies styles to the Tab button slot based on its current state.
 *
 * @param state - The Tab component's current state
 * @param slot - The button slot of the Tab component
 */
export const useTabButtonStyles_unstable = (state: TabState, slot: TabState['root']): TabState => {
  const { appearance, disabled, selected } = state;

  const appearanceClasses = isCircularAppearance(state)
    ? [
        styles.circularBase,
        styles.focusCircular,
        // Appearance class: CSS handles .subtleCircular.selected, .subtleCircular.disabled, etc.
        appearance === 'subtle-circular' ? styles.subtleCircular : styles.filledCircular,
        selected && styles.selected,
        disabled && styles.disabled,
      ]
    : [
        styles.focusBase,
        !disabled && appearance === 'subtle' && styles.subtle,
        !disabled && appearance === 'transparent' && styles.transparent,
        !disabled && selected && styles.selected,
        disabled && styles.disabled,
      ];

  slot.className = clsx(
    styles.button,
    // The indicator styles already put the layout classes on the root.
    slot !== state.root && getLayoutClasses(state),
    appearanceClasses,
    slot.className,
  );

  return state;
};

/**
 * Applies styles to the Tab icon, content and reserved-space content slots.
 */
export const useTabContentStyles_unstable = (state: TabState): TabState => {
  if (state.icon) {
    // Icon size is driven by `.large :global(.fui-Tab__icon)` in CSS.
    // Icon fill swap (selected) is driven by `.selected :global(.fui-Tab__icon) .fui-Icon-*` in CSS.

    state.icon.className = clsx(tabClassNames.icon, styles.icon, state.icon.className);
  }

  const positionClass = state.icon ? styles.contentIconBefore : styles.contentNoIconBefore;

  if (state.contentReservedSpace) {
    state.contentReservedSpace.className = clsx(
      tabReservedSpaceClassNames.content,
      styles.content,
      positionClass,
      styles.contentPlaceholder,
      state.content.className,
    );
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    state.contentReservedSpaceClassName = state.contentReservedSpace.className;
  }

  // Content size (large) and selected weight are handled by descendant CSS from the button's
  // .large and .selected classes — no conditional class needed in the hook.

  state.content.className = clsx(tabClassNames.content, styles.content, positionClass, state.content.className);

  return state;
};

export const useTabStyles_unstable = (state: TabState): TabState => {
  useTabIndicatorStyles_unstable(state);
  useTabButtonStyles_unstable(state, state.root);
  useTabContentStyles_unstable(state);

  return state;
};
