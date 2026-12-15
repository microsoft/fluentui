/** @jsxRuntime automatic */
/** @jsxImportSource @fluentui/react-jsx-runtime */

import { assertSlots } from '@fluentui/react-utilities';
import type { JSXElement } from '@fluentui/react-utilities';
import { Provider_unstable as Provider } from '@fluentui/react-shared-contexts';
import type { ProviderContextValues, ProviderSlots, ProviderState } from './Provider.types';

/**
 * Render the final JSX of Provider
 */
export const renderProvider = (state: ProviderState, contextValues: ProviderContextValues): JSXElement => {
  assertSlots<ProviderSlots>(state);

  return (
    <Provider value={contextValues.provider}>
      <state.root />
    </Provider>
  );
};
