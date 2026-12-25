'use client';

import * as React from 'react';
import { useFieldControlProps_unstable } from '@fluentui/react-field';
import { useRatingBase_unstable } from '@fluentui/react-rating';

import { RatingItem } from './RatingItem';
import { toDataAttributeValue } from '../../utils';
import type { RatingProps, RatingState } from './Rating.types';

/**
 * Returns the state for a Rating component, given its props and ref.
 * The returned state can be modified with hooks before being passed to `renderRating`.
 */
export const useRating = (props: RatingProps, ref: React.Ref<HTMLDivElement>): RatingState => {
  // Associates the radiogroup with a surrounding <Field> label, hint, validation message and required state.
  const { max = 5, ...fieldProps } = useFieldControlProps_unstable(props);

  const state: RatingState = useRatingBase_unstable(fieldProps, ref);

  const rootChildren = React.useMemo(() => {
    return Array.from(Array(max), (_, i) => <RatingItem value={i + 1} key={i + 1} />);
  }, [max]);

  /* eslint-disable react-hooks/immutability -- intentional: decorate base state with default items and data-* attrs */
  // Only omitted children get the default items; an explicit `null` renders none.
  if (state.root.children === undefined) {
    state.root.children = rootChildren;
  }
  const ariaInvalid = state.root['aria-invalid'];
  state.root['data-invalid'] = toDataAttributeValue(!!ariaInvalid && ariaInvalid !== 'false');
  /* eslint-enable react-hooks/immutability */

  return state;
};
