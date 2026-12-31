/** @jsxRuntime automatic */
/** @jsxImportSource @fluentui/react-jsx-runtime */

import { assertSlots } from '@fluentui/react-utilities';
import type { JSXElement } from '@fluentui/react-utilities';
import type { SpinnerBaseState, SpinnerSlots } from './Spinner.types';

/**
 * Render the final JSX of Spinner
 */
export const renderSpinner_unstable = (state: SpinnerBaseState): JSXElement => {
  assertSlots<SpinnerSlots>(state);
  const { labelPosition, shouldRenderSpinner } = state;

  const spinnerElement = state.spinner ? (
    <state.spinner>{state.spinnerTail && <state.spinnerTail />}</state.spinner>
  ) : null;

  return (
    <state.root>
      {state.label && shouldRenderSpinner && (labelPosition === 'above' || labelPosition === 'before') && (
        <state.label />
      )}
      {spinnerElement &&
        shouldRenderSpinner &&
        (state.spinnerMotion ? <state.spinnerMotion>{spinnerElement}</state.spinnerMotion> : spinnerElement)}
      {state.label && shouldRenderSpinner && (labelPosition === 'below' || labelPosition === 'after') && (
        <state.label />
      )}
    </state.root>
  );
};
