// Named imports only - a namespace import keeps every export name as a string property in the minified output,
// which no consumer ships, and inflates the measured size.
import {
  IdPrefixProvider,
  SSRProvider,
  assertSlots,
  elementContains,
  getTriggerChild,
  isHTMLElement,
  mergeCallbacks,
  omit,
  resetIdsForTests,
  slot,
  toDataAttributeValue,
  useAnimationFrame,
  useCallbackRef,
  useEventCallback,
  useId,
  useIsSSR,
  useIsomorphicLayoutEffect,
  useMergedRefs,
  useTimeout,
} from '@fluentui/react-headless-components-preview/utils';

console.log(
  IdPrefixProvider,
  SSRProvider,
  assertSlots,
  elementContains,
  getTriggerChild,
  isHTMLElement,
  mergeCallbacks,
  omit,
  resetIdsForTests,
  slot,
  toDataAttributeValue,
  useAnimationFrame,
  useCallbackRef,
  useEventCallback,
  useId,
  useIsSSR,
  useIsomorphicLayoutEffect,
  useMergedRefs,
  useTimeout,
);

export default {
  name: '@fluentui/react-headless-components-preview/utils',
};
