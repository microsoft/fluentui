'use client';

import * as React from 'react';
import type { ProviderContextValues, ProviderState } from './Provider.types';

export const useProviderContextValues = (state: ProviderState): ProviderContextValues => {
  const { dir, targetDocument } = state;
  const provider = React.useMemo(() => ({ dir, targetDocument }), [dir, targetDocument]);

  return { provider };
};
