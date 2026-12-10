'use client';

import * as React from 'react';
import { useInlineDrawerBase_unstable } from '@fluentui/react-drawer';

import { toDataAttributeValue } from '../../../utils';
import type { InlineDrawerProps, InlineDrawerState } from './InlineDrawer.types';

// React 19 renders the boolean `inert` prop, React < 19 only renders it as a string (e.g. `inert=""`).
const supportsBooleanInert = parseInt(React.version.split('.')[0], 10) >= 19;

/**
 * Returns the state for an InlineDrawer component, given its props and ref.
 */
export const useInlineDrawer = (props: InlineDrawerProps, ref: React.Ref<HTMLElement>): InlineDrawerState => {
  const state: InlineDrawerState = useInlineDrawerBase_unstable(props, ref);
  const { open, position, unmountOnClose } = state;

  // A closed drawer that stays mounted is `aria-hidden`, so its content must not be focusable either. `inert` (not
  // `hidden`) keeps the drawer in layout, so consumers can still transition it closed with `[data-open]` styles.
  // `inert` is missing from the HTML attributes of @types/react < 19
  const root = state.root as unknown as { inert?: unknown };
  const consumerInert = root.inert;
  const shouldBeInert = (!unmountOnClose && !open) || Boolean(consumerInert) || consumerInert === '';

  if (shouldBeInert) {
    // eslint-disable-next-line react-hooks/immutability
    root.inert = supportsBooleanInert ? true : '';
  } else {
    // eslint-disable-next-line react-hooks/immutability
    delete root.inert;
  }
  // eslint-disable-next-line react-hooks/immutability
  state.root['data-open'] = toDataAttributeValue(open);
  // eslint-disable-next-line react-hooks/immutability
  state.root['data-position'] = position;

  return state;
};
