'use client';

import * as React from 'react';
import { useInlineDrawerBase_unstable } from '@fluentui/react-drawer';

import { toDataAttributeValue } from '../../../utils';
import type { InlineDrawerProps, InlineDrawerState } from './InlineDrawer.types';

const IS_REACT_19_OR_HIGHER = parseInt(React.version, 10) >= 19;
// React 19 supports boolean `inert`; older versions require an empty string to avoid warnings and dropped attributes.
const INERT_ATTRIBUTE_VALUE = (IS_REACT_19_OR_HIGHER ? true : '') as boolean;

/**
 * Returns the state for an InlineDrawer component, given its props and ref.
 */
export const useInlineDrawer = (props: InlineDrawerProps, ref: React.Ref<HTMLElement>): InlineDrawerState => {
  const state: InlineDrawerState = useInlineDrawerBase_unstable(props, ref);
  const { open, position, unmountOnClose } = state;
  const consumerInert = (state.root as { inert?: unknown }).inert;
  const inert = (!unmountOnClose && !open) || Boolean(consumerInert) || consumerInert === '';

  // eslint-disable-next-line react-hooks/immutability
  state.root.inert = inert ? INERT_ATTRIBUTE_VALUE : undefined;
  // eslint-disable-next-line react-hooks/immutability
  state.root['data-open'] = toDataAttributeValue(open);
  // eslint-disable-next-line react-hooks/immutability
  state.root['data-position'] = position;

  return state;
};
