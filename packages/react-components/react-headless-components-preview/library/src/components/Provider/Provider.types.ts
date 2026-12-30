import type * as React from 'react';
import type { ProviderContextValue_unstable as ProviderContextValue } from '@fluentui/react-shared-contexts';
import type { ComponentProps, ComponentState, Slot } from '@fluentui/react-utilities';

export type ProviderSlots = {
  /**
   * The root renders a `React.Fragment`, so Provider doesn't add an element to the DOM. Its props are spelled out
   * instead of using `React.FragmentProps`, which only exists in `@types/react@>=19` and breaks type-checking for
   * consumers on older React types.
   */
  root: Slot<{ children?: React.ReactNode }>;
};

/**
 * Provider Props
 */
export type ProviderProps = ComponentProps<ProviderSlots> & {
  /**
   * Sets the direction of text for the components rendered inside.
   *
   * @default inherited from the parent Provider, or 'ltr'
   */
  dir?: ProviderContextValue['dir'];

  /**
   * Provides the document the components are rendered into, e.g. when rendering into an iframe.
   *
   * @default inherited from the parent Provider, or the global document
   */
  targetDocument?: ProviderContextValue['targetDocument'];
};

/**
 * State used in rendering Provider
 */
export type ProviderState = ComponentState<ProviderSlots> & ProviderContextValue;

/**
 * Values of the contexts provided by Provider
 */
export type ProviderContextValues = {
  provider: ProviderContextValue;
};
