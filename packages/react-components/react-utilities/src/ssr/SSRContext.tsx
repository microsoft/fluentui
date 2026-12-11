'use client';

import * as React from 'react';
import { canUseDOM } from './canUseDOM';

/**
 * To support SSR, the auto incrementing id counter is stored in a context. This allows it to be reset on every request
 * to ensure the client and server are consistent.
 *
 * @internal
 */
export type SSRContextValue = {
  current: number;
};

/**
 * Default context value to use in case there is no SSRProvider. This is fine for client-only apps.
 *
 * @internal
 */
export const defaultSSRContextValue: SSRContextValue = {
  current: 0,
};

export const SSRContext = React.createContext<SSRContextValue | undefined>(undefined) as React.Context<SSRContextValue>;

// Checking if useSyncExternalStore is available on React (React 18+). String concatenation is used to prevent bundlers
// from complaining with older versions of React.
const useSyncExternalStore = (React as never)['useSyncExternal' + 'Store'] as
  | (<T>(subscribe: (onStoreChange: () => void) => () => void, getSnapshot: () => T, getServerSnapshot: () => T) => T)
  | undefined;

// Stable references are required by useSyncExternalStore() to avoid re-subscribing on every render.
const noop = () => undefined;
const subscribe = () => noop;
const getFalse = () => false;
const getTrue = () => true;

// Returns the initial value of useIsSSR(). The implementation is selected once at module scope, based on whether
// useSyncExternalStore() is available, so a component always runs the same hooks in the same order:
// - React 18+: React uses the server snapshot ("true" in SSRProvider) when rendering on a server and while hydrating,
//   and the client snapshot ("false") for components mounted after hydration (or rendered only on the client).
// - React < 18: every component within an SSRProvider starts with "true" (previous behavior).
const useInitialIsSSR: (isInSSRContext: boolean) => boolean = useSyncExternalStore
  ? function useInitialIsSSRModern(isInSSRContext) {
      return useSyncExternalStore(subscribe, getFalse, isInSSRContext ? getTrue : getFalse);
    }
  : function useInitialIsSSRLegacy(isInSSRContext) {
      return isInSSRContext;
    };

/**
 * @internal
 */
export function useSSRContext(): SSRContextValue {
  return React.useContext(SSRContext) ?? defaultSSRContextValue;
}

/**
 * When using SSR with Fluent UI, applications must be wrapped in an SSRProvider. This ensures that auto generated ids
 * are consistent between the client and server.
 *
 * @public
 */
export const SSRProvider: React.FC<{ children: React.ReactNode }> = props => {
  const [value] = React.useState<SSRContextValue>(() => ({ current: 0 }));

  return <SSRContext.Provider value={value}>{props.children}</SSRContext.Provider>;
};

/**
 * Returns whether the component is currently being server side rendered or hydrated on the client. Can be used to delay
 * browser-specific rendering until after hydration.
 *
 * Within an SSRProvider, returns "true" when rendering on a server and when hydrating server rendered markup on the
 * client; hydrated components re-render with "false" right after hydration is committed (from a layout effect, i.e.
 * before the browser paints). Components mounted on the client after hydration get "false" immediately and don't
 * re-render (React 18+). With React 17 and older, every component within an SSRProvider starts with "true" and
 * re-renders with "false" after mounting (previous behavior).
 *
 * Without an SSRProvider, always returns "false".
 */
export function useIsSSR(): boolean {
  const isInSSRContext = useSSRContext() !== defaultSSRContextValue;

  // If we are rendering in a non-DOM environment, and there's no SSRProvider, provide a warning to hint to the
  // developer to add one.
  if (process.env.NODE_ENV !== 'production') {
    if (!isInSSRContext && !canUseDOM()) {
      // eslint-disable-next-line no-console
      console.error(/** #__DE-INDENT__ */ `
        @fluentui/react-components [${useIsSSR.name}]:
        When server rendering, you must wrap your application in an <SSRProvider> to ensure consistent ids are generated between the client and server.


        Check documentation at https://aka.ms/fluentui-ssr.
      `);
    }
  }

  const initialIsSSR = useInitialIsSSR(isInSSRContext);

  // The value is kept in state, so it stays the same across re-renders caused by render phase updates during hydration
  // (React 18 reads the client snapshot of useSyncExternalStore() in them, which would cause a hydration mismatch).
  const [isSSR, setIsSSR] = React.useState(initialIsSSR);

  // If on the client, and the component was initially server rendered, then schedule a layout effect to update the
  // component after hydration.
  if (canUseDOM() && isInSSRContext) {
    // This if statement technically breaks the rules of hooks, but is safe because the condition never changes after
    // mounting.
    // eslint-disable-next-line
    React.useLayoutEffect(() => {
      if (isSSR) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setIsSSR(false);
      }
    }, [isSSR]);
  }

  return isSSR;
}
