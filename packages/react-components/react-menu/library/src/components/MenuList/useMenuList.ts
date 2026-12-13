'use client';

import * as React from 'react';
import { useMergedRefs, useEventCallback, useControllableState, slot } from '@fluentui/react-utilities';
import {
  useArrowNavigationGroup,
  useFocusFinders,
  TabsterMoveFocusEventName,
  type TabsterMoveFocusEvent,
} from '@fluentui/react-tabster';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import { useHasParentContext } from '@fluentui/react-context-selector';
import { useMenuContext_unstable } from '../../contexts/menuContext';
import { MenuContext } from '../../contexts/menuContext';
import type { MenuListProps, MenuListState } from './MenuList.types';
import { useValidateNesting } from '../../utils/useValidateNesting';

const MENU_ITEM_ROLES = ['menuitem', 'menuitemcheckbox', 'menuitemradio'];
const MENU_ITEM_ROLES_SELECTOR = MENU_ITEM_ROLES.map(role => `[role="${role}"]`).join(',');

/**
 * Returns the props and state required to render the component.
 *
 * Composes with `useMenuListBase_unstable` and adds Tabster-driven keyboard
 * navigation: circular arrow-key focus, a `TabsterMoveFocusEvent` listener
 * that lets `useMenuPopover_unstable` handle Tab key presses, a focus-aware
 * `setFocusByFirstCharacter`, and the `hasIcons` / `hasCheckmarks` slot
 * alignment hints sourced from the parent `MenuContext`.
 */
export const useMenuList_unstable = (props: MenuListProps, ref: React.Ref<HTMLElement>): MenuListState => {
  const menuContext = useMenuContextSelectors();
  const hasMenuContext = useHasParentContext(MenuContext);

  if (usingPropsAndMenuContext(props, menuContext, hasMenuContext)) {
    // TODO throw warnings in development safely
    // eslint-disable-next-line no-console
    console.warn('You are using both MenuList and Menu props, we recommend you to use Menu props when available');
  }

  const wrapperRef = React.useRef<HTMLElement>(null);
  const { findAllFocusable } = useFocusFinders();
  const { targetDocument } = useFluent();
  const focusAttributes = useArrowNavigationGroup({ circular: true });

  const baseState = useMenuListBase_unstable(props, ref);
  if (process.env.NODE_ENV !== 'production') {
    // Development-only check that relies on the `fui-*` classnames of the styled components.
    // It's okay to disable the ESLint rule because we are checking env variable statically (not at runtime)
    // eslint-disable-next-line react-hooks/rules-of-hooks, react-hooks/immutability -- decorates the base state
    baseState.root.ref = useMergedRefs(baseState.root.ref, useValidateNesting('MenuList')) as React.Ref<HTMLDivElement>;
  }
  // recreate root non-mutatively: merge wrapperRef so the effect below can
  // observe the rendered DOM element, and add Tabster arrow-nav attributes
  const mergedRootRef = useMergedRefs(baseState.root.ref, wrapperRef) as React.Ref<HTMLDivElement>;

  React.useEffect(() => {
    const element = wrapperRef.current;

    if (!hasMenuContext || !targetDocument || !element) {
      return;
    }

    const onTabsterMoveFocus = (e: TabsterMoveFocusEvent) => {
      const nextElement = e.detail.next;
      if (nextElement && element.contains(targetDocument.activeElement) && !element.contains(nextElement)) {
        // Preventing Tabster from handling Tab press, useMenuPopover will handle it.
        e.preventDefault();
      }
    };

    targetDocument.addEventListener(TabsterMoveFocusEventName, onTabsterMoveFocus);
    return () => {
      targetDocument.removeEventListener(TabsterMoveFocusEventName, onTabsterMoveFocus);
    };
  }, [hasMenuContext, targetDocument]);

  const setFocusByFirstCharacter = React.useCallback(
    (e: React.KeyboardEvent<HTMLElement>, itemEl: HTMLElement) => {
      if (!wrapperRef.current) {
        return;
      }
      const menuItems = findAllFocusable(
        wrapperRef.current,
        (el: HTMLElement) => el.hasAttribute('role') && MENU_ITEM_ROLES.indexOf(el.getAttribute('role')!) !== -1,
      );
      focusItemMatchingFirstCharacter(menuItems, e.key, itemEl);
    },
    [findAllFocusable],
  );

  return {
    ...baseState,
    root: {
      ...focusAttributes,
      ...baseState.root,
      ref: mergedRootRef,
    },
    setFocusByFirstCharacter,
  };
};

/**
 * Base hook for MenuList component, produces state required to render the component.
 *
 * Does not invoke any Tabster APIs internally: arrow-key navigation and the
 * focus-aware `setFocusByFirstCharacter` are added by the wrapper
 * `useMenuList_unstable`. The base's `setFocusByFirstCharacter` walks the DOM
 * via `querySelectorAll` and does not filter by Tabster's focusability rules,
 * so consumers integrating their own focus management should layer that on top.
 *
 * @param props - props from this instance of MenuList
 * @param ref - reference to root HTMLElement of MenuList
 */
export const useMenuListBase_unstable = (props: MenuListProps, ref: React.Ref<HTMLElement>): MenuListState => {
  const {
    checkedValues: checkedValuesProp,
    defaultCheckedValues,
    hasCheckmarks,
    hasIcons,
    onCheckedValueChange,
    ...rest
  } = props;
  const triggerId = useMenuContext_unstable(context => context.triggerId);
  const checkedValuesContext = useMenuContext_unstable(context => context.checkedValues);
  const onCheckedValueChangeContext = useMenuContext_unstable(context => context.onCheckedValueChange);
  const hasIconsContext = useMenuContext_unstable(context => context.hasIcons);
  const hasCheckmarksContext = useMenuContext_unstable(context => context.hasCheckmarks);
  const hasMenuContext = useHasParentContext(MenuContext);

  const innerRef = React.useRef<HTMLElement>(null);

  const setFocusByFirstCharacter = React.useCallback((e: React.KeyboardEvent<HTMLElement>, itemEl: HTMLElement) => {
    if (!innerRef.current) {
      return;
    }
    const menuItems = Array.from(innerRef.current.querySelectorAll<HTMLElement>(MENU_ITEM_ROLES_SELECTOR));
    focusItemMatchingFirstCharacter(menuItems, e.key, itemEl);
  }, []);

  const [checkedValues, setCheckedValues] = useControllableState({
    state: checkedValuesProp ?? (hasMenuContext ? checkedValuesContext : undefined),
    defaultState: defaultCheckedValues,
    initialState: {},
  });

  const handleCheckedValueChange = onCheckedValueChange ?? (hasMenuContext ? onCheckedValueChangeContext : undefined);

  const toggleCheckbox = useEventCallback(
    (e: React.MouseEvent | React.KeyboardEvent, name: string, value: string, checked: boolean) => {
      const checkedItems = checkedValues?.[name] || [];
      const newCheckedItems = [...checkedItems];
      if (checked) {
        newCheckedItems.splice(newCheckedItems.indexOf(value), 1);
      } else {
        newCheckedItems.push(value);
      }

      handleCheckedValueChange?.(e, { name, checkedItems: newCheckedItems });
      setCheckedValues(s => ({ ...s, [name]: newCheckedItems }));
    },
  );

  const selectRadio = useEventCallback((e: React.MouseEvent | React.KeyboardEvent, name: string, value: string) => {
    const newCheckedItems = [value];
    setCheckedValues(s => ({ ...s, [name]: newCheckedItems }));
    handleCheckedValueChange?.(e, { name, checkedItems: newCheckedItems });
  });

  return {
    components: {
      root: 'div',
    },
    root: slot.always(
      {
        // FIXME:
        // `ref` is wrongly assigned to be `HTMLElement` instead of `HTMLDivElement`
        // but since it would be a breaking change to fix it, we are casting ref to it's proper type
        ref: useMergedRefs(ref, innerRef) as React.Ref<HTMLDivElement>,
        role: 'menu',
        'aria-labelledby': triggerId,
        ...rest,
      },
      { elementType: 'div' },
    ),
    checkedValues,
    hasIcons: hasIcons ?? hasIconsContext ?? false,
    hasCheckmarks: hasCheckmarks ?? hasCheckmarksContext ?? false,
    hasMenuContext,
    setFocusByFirstCharacter,
    selectRadio,
    toggleCheckbox,
  };
};

/**
 * Focuses the next menu item whose textContent starts with the typed character,
 * wrapping around the list. Shared between the Tabster-free base impl and the
 * Tabster-aware wrapper.
 */
const focusItemMatchingFirstCharacter = (menuItems: HTMLElement[], key: string, current: HTMLElement) => {
  let startIndex = menuItems.indexOf(current) + 1;
  if (startIndex === menuItems.length) {
    startIndex = 0;
  }

  const firstChars = menuItems.map(menuItem => menuItem.textContent?.charAt(0).toLowerCase());
  const char = key.toLowerCase();

  const getIndexFirstChars = (start: number) => {
    for (let i = start; i < firstChars.length; i++) {
      if (char === firstChars[i]) {
        return i;
      }
    }
    return -1;
  };

  let index = getIndexFirstChars(startIndex);
  if (index === -1) {
    index = getIndexFirstChars(0);
  }
  if (index > -1) {
    menuItems[index].focus();
  }
};

/**
 * Adds some sugar to fetching multiple context selector values
 */
const useMenuContextSelectors = () => {
  const checkedValues = useMenuContext_unstable(context => context.checkedValues);
  const onCheckedValueChange = useMenuContext_unstable(context => context.onCheckedValueChange);
  const triggerId = useMenuContext_unstable(context => context.triggerId);
  const hasIcons = useMenuContext_unstable(context => context.hasIcons);
  const hasCheckmarks = useMenuContext_unstable(context => context.hasCheckmarks);

  return {
    checkedValues,
    onCheckedValueChange,
    triggerId,
    hasIcons,
    hasCheckmarks,
  };
};

/**
 * Helper function to detect if props and MenuContext values are both used
 */
const usingPropsAndMenuContext = (
  props: MenuListProps,
  contextValue: ReturnType<typeof useMenuContextSelectors>,
  hasMenuContext: boolean,
) => {
  let isUsingPropsAndContext = false;
  for (const val in contextValue) {
    if (props[val as keyof Omit<typeof contextValue, 'hasMenuContext' | 'onCheckedValueChange' | 'triggerId'>]) {
      isUsingPropsAndContext = true;
    }
  }

  return hasMenuContext && isUsingPropsAndContext;
};
