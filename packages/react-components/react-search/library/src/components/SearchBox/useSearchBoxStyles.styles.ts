'use client';

import { makeResetStyles, makeStyles, mergeClasses } from '@griffel/react';
import type { SearchBoxSlots, SearchBoxState } from './SearchBox.types';
import type { SlotClassNames } from '@fluentui/react-utilities';
import { SLOT_RENDER_FUNCTION_SYMBOL } from '@fluentui/react-utilities';
import { tokens } from '@fluentui/react-theme';
import { useInputStyles_unstable } from '@fluentui/react-input';

export const searchBoxClassNames: SlotClassNames<SearchBoxSlots> = {
  root: 'fui-SearchBox',
  dismiss: 'fui-SearchBox__dismiss',
  contentAfter: 'fui-SearchBox__contentAfter',
  contentBefore: 'fui-SearchBox__contentBefore',
  input: 'fui-SearchBox__input',
};

/**
 * Styles for the root slot
 */
const useRootStyles = makeStyles({
  small: {
    columnGap: 0,
    maxWidth: '468px',

    paddingLeft: tokens.spacingHorizontalSNudge,
    paddingRight: tokens.spacingHorizontalSNudge,
  },
  medium: {
    columnGap: 0,
    maxWidth: '468px',

    paddingLeft: tokens.spacingHorizontalS,
    paddingRight: tokens.spacingHorizontalS,
  },
  large: {
    columnGap: 0,
    maxWidth: '468px',

    paddingLeft: tokens.spacingHorizontalMNudge,
    paddingRight: tokens.spacingHorizontalMNudge,
  },

  input: {
    paddingLeft: tokens.spacingHorizontalSNudge,
    paddingRight: 0,

    // removes the WebKit pseudoelement styling
    '::-webkit-search-decoration': {
      display: 'none',
    },
    '::-webkit-search-cancel-button': {
      display: 'none',
    },
  },

  unfocusedNoContentAfter: {
    paddingRight: 0,
  },
});

const useInputStyles = makeStyles({
  small: {
    paddingRight: tokens.spacingHorizontalSNudge,
  },
  medium: {
    paddingRight: tokens.spacingHorizontalS,
  },
  large: {
    paddingRight: tokens.spacingHorizontalMNudge,
  },
});

const useContentAfterStyles = makeStyles({
  contentAfter: {
    paddingLeft: tokens.spacingHorizontalM,
    columnGap: tokens.spacingHorizontalXS,
  },
  rest: {
    height: 0,
    width: 0,
    paddingLeft: 0,
    overflow: 'hidden',
  },
});

const useDismissClassName = makeResetStyles({
  boxSizing: 'border-box',
  color: tokens.colorNeutralForeground3, // "icon color" in design spec
  display: 'flex',
  // special case styling for icons (most common case) to ensure they're centered vertically
  // size: medium (default)
  '> svg, > .fui-Icon-font': { fontSize: '20px' },
  cursor: 'pointer',
});

const useDismissStyles = makeStyles({
  disabled: {
    color: tokens.colorNeutralForegroundDisabled,
  },
  hidden: {
    display: 'none',
  },
  // Ensure resizable icons show up with the proper font size
  small: {
    '> svg, > .fui-Icon-font': { fontSize: '16px' },
  },
  medium: {
    // included in useDismissClassName
  },
  large: {
    '> svg, > .fui-Icon-font': { fontSize: '24px' },
  },
});

/**
 * Apply styling to the SearchBox slots based on the state
 */
export const useSearchBoxStyles_unstable = (state: SearchBoxState): SearchBoxState => {
  const { disabled, focused, size } = state;

  // The dismiss button only clears the value, so it is hidden while there is no value
  const hasValue = !!state.input.value;
  // contentAfter has content of its own when it has children that render (not '' or a boolean) or a render function
  const contentAfterChildren = state.contentAfter?.children;
  const hasContentAfterContent =
    !!state.contentAfter &&
    (((contentAfterChildren ?? '') !== '' && typeof contentAfterChildren !== 'boolean') ||
      SLOT_RENDER_FUNCTION_SYMBOL in state.contentAfter);
  // contentAfter stays collapsed at rest, and on focus unless it has a dismiss button to show or content of its own
  const showContentAfter = focused && ((hasValue && !!state.dismiss) || hasContentAfterContent);

  const rootStyles = useRootStyles();
  const inputStyles = useInputStyles();
  const contentAfterStyles = useContentAfterStyles();
  const dismissClassName = useDismissClassName();
  const dismissStyles = useDismissStyles();

  // eslint-disable-next-line react-hooks/immutability
  state.root.className = mergeClasses(
    searchBoxClassNames.root,
    rootStyles[size],
    !showContentAfter && rootStyles.unfocusedNoContentAfter,
    state.root.className,
  );
  // eslint-disable-next-line react-hooks/immutability
  state.input.className = mergeClasses(
    searchBoxClassNames.input,
    rootStyles.input,
    !showContentAfter && inputStyles[size],
    state.input.className,
  );

  if (state.dismiss) {
    // eslint-disable-next-line react-hooks/immutability
    state.dismiss.className = mergeClasses(
      searchBoxClassNames.dismiss,
      dismissClassName,
      disabled && dismissStyles.disabled,
      !hasValue && dismissStyles.hidden,
      dismissStyles[size],

      state.dismiss.className,
    );
  }

  if (state.contentBefore) {
    // eslint-disable-next-line react-hooks/immutability
    state.contentBefore.className = mergeClasses(searchBoxClassNames.contentBefore, state.contentBefore.className);
  }

  if (state.contentAfter) {
    // eslint-disable-next-line react-hooks/immutability
    state.contentAfter.className = mergeClasses(
      searchBoxClassNames.contentAfter,
      contentAfterStyles.contentAfter,

      !showContentAfter && contentAfterStyles.rest,

      state.contentAfter.className,
    );
  } else if (state.dismiss) {
    // eslint-disable-next-line react-hooks/immutability
    state.dismiss.className = mergeClasses(state.dismiss.className, contentAfterStyles.contentAfter);
  }

  useInputStyles_unstable(state);

  return state;
};
