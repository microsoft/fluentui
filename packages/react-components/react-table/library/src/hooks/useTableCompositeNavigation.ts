'use client';

import * as React from 'react';
import { useFluent_unstable as useFluent } from '@fluentui/react-shared-contexts';
import { ArrowDown, ArrowRight, ArrowUp, ArrowLeft } from '@fluentui/keyboard-keys';
import type { TabsterDOMAttribute } from '@fluentui/react-tabster';
import {
  useArrowNavigationGroup,
  useFocusableGroup,
  useMergedTabsterAttributes_unstable,
  useFocusFinders,
  GroupperMoveFocusEvent,
  MoverMoveFocusEvent,
  GroupperMoveFocusActions,
  MoverKeys,
} from '@fluentui/react-tabster';
import { isHTMLElement } from '@fluentui/react-utilities';
import { needsArrowKeys } from '../utils/dataGridDomNavigation';

export function useTableCompositeNavigation(): {
  onTableKeyDown: React.KeyboardEventHandler;
  tableTabsterAttribute: TabsterDOMAttribute;
  tableRowTabsterAttribute: TabsterDOMAttribute;
} {
  const horizontalAttr = useArrowNavigationGroup({ axis: 'horizontal' });
  const gridAttr = useArrowNavigationGroup({ axis: 'grid' });
  const groupperAttr = useFocusableGroup({ tabBehavior: 'limited-trap-focus' });
  const { findFirstFocusable } = useFocusFinders();
  const { targetDocument } = useFluent();

  const rowAttr = useMergedTabsterAttributes_unstable(horizontalAttr, groupperAttr);

  const onKeyDown: React.KeyboardEventHandler = React.useCallback(
    e => {
      // A control in the cell has used the key already, for example a Dropdown that opens its list
      if (!targetDocument || e.defaultPrevented) {
        return;
      }

      let activeElement = targetDocument.activeElement;
      if (!activeElement || !e.currentTarget.contains(activeElement)) {
        return;
      }
      if (isHTMLElement(activeElement) && needsArrowKeys(activeElement)) {
        return;
      }
      const activeElementRole = activeElement.getAttribute('role');

      // Enter groupper when in row focus mode to navigate cells
      if (e.key === ArrowRight && activeElementRole === 'row' && isHTMLElement(activeElement)) {
        findFirstFocusable(activeElement)?.focus();
      }

      if (activeElementRole === 'row') {
        return;
      }

      const isInCell = (() => {
        let cur = isHTMLElement(activeElement) ? activeElement : null;
        while (cur) {
          const curRole = cur.getAttribute('role');
          if (curRole === 'cell' || curRole === 'gridcell') {
            return true;
          }

          cur = cur.parentElement;
        }

        return false;
      })();

      // Escape groupper focus trap before arrow left, arrow down or arrow up
      if (e.key === ArrowLeft && isInCell) {
        activeElement.dispatchEvent(new GroupperMoveFocusEvent({ action: GroupperMoveFocusActions.Escape }));
        return;
      }
      if ((e.key === ArrowDown || e.key === ArrowUp) && isInCell) {
        activeElement.dispatchEvent(new GroupperMoveFocusEvent({ action: GroupperMoveFocusActions.Escape }));

        activeElement = targetDocument.activeElement;

        if (activeElement) {
          activeElement.dispatchEvent(new MoverMoveFocusEvent({ key: MoverKeys[e.key] }));
        }
      }
    },
    [targetDocument, findFirstFocusable],
  );

  return {
    onTableKeyDown: onKeyDown,
    tableTabsterAttribute: gridAttr,
    tableRowTabsterAttribute: rowAttr,
  };
}
