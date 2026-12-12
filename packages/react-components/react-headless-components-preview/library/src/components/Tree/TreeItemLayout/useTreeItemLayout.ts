'use client';

import type * as React from 'react';
import {
  useTreeContext_unstable,
  useTreeItemContext_unstable,
  useTreeItemLayoutBase_unstable,
} from '@fluentui/react-tree';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import { mergeCallbacks, useEventCallback, useIsomorphicLayoutEffect } from '@fluentui/react-utilities';

import type { TreeItemLayoutProps, TreeItemLayoutState } from './TreeItemLayout.types';
import { useTreeItemContext } from '../TreeItem/useTreeItem';
import { toDataAttributeValue } from '../../../utils';

// Actions elements whose `dir` was written by `syncActionsDir` rather than by the consumer
const actionsWithAppliedDir = new WeakSet<HTMLElement>();

// Matches the ancestor direction check of `useTreeItem`, which ignores empty or invalid `dir` values
const hasValidAncestorDir = (el: HTMLElement): boolean => {
  let current = el.parentElement?.closest('[dir]');
  while (current) {
    const value = current.getAttribute('dir')?.toLowerCase();
    if (value === 'ltr' || value === 'rtl' || value === 'auto') {
      return true;
    }
    current = current.parentElement?.closest('[dir]');
  }
  return false;
};

// The tree item falls back to the direction of the Provider, which doesn't have to write `dir` to the DOM, while the
// actions focusgroup follows the CSS direction. Without an ancestor with a `dir` attribute, the actions get the
// direction of the Provider, so the arrow keys move between the item and its actions in the same direction.
// This is a plain function rather than an event callback, because focus can enter the actions (e.g. `autoFocus`)
// before the layout effects of the TreeItemLayout run.
const syncActionsDir = (actions: HTMLElement | null, dir: 'ltr' | 'rtl' | undefined, hasConsumerDir: boolean): void => {
  if (!actions) {
    return;
  }

  if (actionsWithAppliedDir.has(actions) && actions.getAttribute('dir') !== 'rtl') {
    // The applied `dir` was replaced, e.g. by the consumer's render callback of the actions slot
    actionsWithAppliedDir.delete(actions);
    return;
  }

  if (!hasConsumerDir && dir === 'rtl' && !hasValidAncestorDir(actions)) {
    // A `dir` written by the consumer's render callback of the actions slot must be kept
    if (!actionsWithAppliedDir.has(actions) && actions.hasAttribute('dir')) {
      return;
    }
    actions.setAttribute('dir', 'rtl');
    actionsWithAppliedDir.add(actions);
  } else if (actionsWithAppliedDir.has(actions)) {
    // A `dir` supplied by the consumer has already been written by React and must be kept
    if (!hasConsumerDir) {
      actions.removeAttribute('dir');
    }
    actionsWithAppliedDir.delete(actions);
  }
};

/**
 * Returns the state for a TreeItemLayout component, given its props and ref.
 * The returned state can be modified with hooks before being passed to `renderTreeItemLayout`.
 */
export const useTreeItemLayout = (props: TreeItemLayoutProps, ref: React.Ref<HTMLElement>): TreeItemLayoutState => {
  const disabled = useTreeItemContext(context => context.disabled ?? false);
  const state: TreeItemLayoutState = { ...useTreeItemLayoutBase_unstable(props, ref), disabled };
  const navigationMode = useTreeContext_unstable(ctx => ctx.navigationMode ?? 'tree');
  const selectionMode = useTreeContext_unstable(ctx => ctx.selectionMode);
  const treeItemRef = useTreeItemContext_unstable(ctx => ctx.treeItemRef);
  const actionsRef = useTreeItemContext_unstable(ctx => ctx.actionsRef);
  const { dir } = useFluent();
  const hasActions = Boolean(state.actions);
  const hasConsumerActionsDir = state.actions?.dir !== undefined;

  // Synced on mount, whenever focus enters the actions and before arrow keys are handled by the focusgroup,
  // so `dir` changes of an ancestor are picked up.
  useIsomorphicLayoutEffect(() => {
    const actions = actionsRef && 'current' in actionsRef ? actionsRef.current : null;
    syncActionsDir(actions, dir, hasConsumerActionsDir);
  }, [actionsRef, hasActions, dir, hasConsumerActionsDir]);

  state.root['data-disabled'] = toDataAttributeValue(disabled);
  state.root['data-selection-mode'] = selectionMode === 'none' ? undefined : selectionMode;

  // Clicking the selector focuses the native input, which does not handle tree navigation,
  // so focus is moved back to the tree item unless the consumer prevented the click.
  const focusTreeItem = useEventCallback((event: React.MouseEvent<HTMLInputElement>) => {
    if (!disabled && !event.defaultPrevented) {
      treeItemRef?.current?.focus();
    }
  });

  if (state.selector) {
    state.selector.disabled = disabled || state.selector.disabled;
    state.selector.onClick = mergeCallbacks(state.selector.onClick, focusTreeItem);
  }

  if (state.actions) {
    // Arrow keys move between the actions, wrapping around unless the tree is a treegrid, where ArrowLeft
    // moves focus back to the tree item from the last action it reaches: the first one, or the last one in RTL.
    state.actions.focusgroup = `toolbar inline${navigationMode === 'tree' ? ' wrap' : ''}`;
    state.actions.onFocus = mergeCallbacks(state.actions.onFocus, (event: React.FocusEvent<HTMLElement>) => {
      syncActionsDir(event.currentTarget, dir, hasConsumerActionsDir);
    });
    state.actions.onKeyDownCapture = mergeCallbacks(
      state.actions.onKeyDownCapture,
      (event: React.KeyboardEvent<HTMLElement>) => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          syncActionsDir(event.currentTarget, dir, hasConsumerActionsDir);
        }
      },
    );
  }

  return state;
};
