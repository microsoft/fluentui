import * as React from 'react';
import * as ReactDOM from 'react-dom';
import { renderToString } from 'react-dom/server';
import { act } from '@testing-library/react';
import { renderHook } from '@testing-library/react-hooks';
import { canUseDOM } from './canUseDOM';
import { SSRProvider } from './SSRContext';
import { useIsSSR } from './useIsSSR';

jest.mock('./canUseDOM', () => {
  const actual = jest.requireActual<typeof import('./canUseDOM')>('./canUseDOM');

  return { canUseDOM: jest.fn(actual.canUseDOM) };
});

const canUseDOMMock = jest.mocked(canUseDOM);
const actualCanUseDOM = jest.requireActual<typeof import('./canUseDOM')>('./canUseDOM').canUseDOM;

// React 17 has no `react-dom/client` (`createRoot`/`hydrateRoot`) and no `useSyncExternalStore`.
const getReactDOMClient = (): typeof import('react-dom/client') | undefined => {
  try {
    return require('react-dom/client');
  } catch {
    return undefined;
  }
};

const reactDOMClient = getReactDOMClient();
const hasUseSyncExternalStore =
  typeof (React as unknown as Record<string, unknown>).useSyncExternalStore === 'function';

// Values returned by useIsSSR() on each render of a component mounted on the client after hydration (or in a client-only
// SSRProvider): React 18+ renders it once, React 17 keeps the previous behavior.
const clientMountRenders = hasUseSyncExternalStore ? [false] : [true, false];

type LegacyReactDOM = {
  hydrate(element: React.ReactElement, container: Element): void;
  render(element: React.ReactElement, container: Element): void;
  unmountComponentAtNode(container: Element): boolean;
};

const legacyReactDOM = ReactDOM as unknown as LegacyReactDOM;

type TestRoot = {
  render(element: React.ReactElement): void;
  unmount(): void;
};

function mount(
  container: HTMLElement,
  element: React.ReactElement,
  options: { hydrate: boolean; onRecoverableError: (error: unknown) => void },
): TestRoot {
  if (reactDOMClient) {
    let root!: import('react-dom/client').Root;

    act(() => {
      if (options.hydrate) {
        root = reactDOMClient.hydrateRoot(container, element, { onRecoverableError: options.onRecoverableError });
      } else {
        root = reactDOMClient.createRoot(container);
        root.render(element);
      }
    });

    return {
      render: nextElement =>
        act(() => {
          root.render(nextElement);
        }),
      unmount: () =>
        act(() => {
          root.unmount();
        }),
    };
  }

  act(() => {
    if (options.hydrate) {
      legacyReactDOM.hydrate(element, container);
    } else {
      legacyReactDOM.render(element, container);
    }
  });

  return {
    render: nextElement =>
      act(() => {
        legacyReactDOM.render(nextElement, container);
      }),
    unmount: () =>
      act(() => {
        legacyReactDOM.unmountComponentAtNode(container);
      }),
  };
}

/** Renders an element to a string as a server (non-DOM environment) would do. */
function renderToStringOnServer(element: React.ReactElement): string {
  canUseDOMMock.mockImplementation(() => false);

  try {
    return renderToString(element);
  } finally {
    canUseDOMMock.mockImplementation(actualCanUseDOM);
  }
}

/** Creates a memoized component that records every value returned by useIsSSR() on each of its renders. */
function createProbe() {
  const renders: boolean[] = [];
  const Probe = () => {
    const isSSR = useIsSSR();

    renders.push(isSSR);

    return <span>{isSSR ? 'server' : 'client'}</span>;
  };

  return { Probe: React.memo(Probe), renders };
}

describe('useIsSSR', () => {
  it('returns "false" outside of SSRProvider', () => {
    const { result } = renderHook(() => useIsSSR());

    expect(result.current).toBe(false);
  });

  it('returns "false" inside SSRProvider on the client once mounted', () => {
    const { result } = renderHook(() => useIsSSR(), { wrapper: SSRProvider });

    expect(result.current).toBe(false);
  });

  describe('render count', () => {
    let container: HTMLElement;
    let root: TestRoot | undefined;
    let errors: unknown[];

    const onRecoverableError = (error: unknown) => errors.push(error);

    beforeEach(() => {
      errors = [];
      jest.spyOn(console, 'error').mockImplementation((...args) => errors.push(args));

      container = document.createElement('div');
      document.body.appendChild(container);
    });

    afterEach(() => {
      root?.unmount();
      root = undefined;
      container.remove();

      jest.restoreAllMocks();
    });

    it('hydrates with "true", then re-renders with "false"; components mounted after hydration render once with "false" (React 18+)', () => {
      const hydrated = createProbe();
      const late = createProbe();

      const App = (props: { showLate: boolean }) => (
        <SSRProvider>
          <hydrated.Probe />
          {props.showLate && <late.Probe />}
        </SSRProvider>
      );

      container.innerHTML = renderToStringOnServer(<App showLate={false} />);

      expect(hydrated.renders).toEqual([true]);
      expect(container.textContent).toBe('server');

      hydrated.renders.length = 0;
      root = mount(container, <App showLate={false} />, { hydrate: true, onRecoverableError });

      expect(hydrated.renders).toEqual([true, false]);
      expect(container.textContent).toBe('client');

      root.render(<App showLate />);

      expect(late.renders).toEqual(clientMountRenders);
      expect(hydrated.renders).toEqual([true, false]);
      expect(container.textContent).toBe('clientclient');

      expect(errors).toEqual([]);
    });

    it('renders components mounted by the post-hydration re-render of a hydrated parent once with "false" (React 18+)', () => {
      const afterHydration = createProbe();

      const ClientOnly = () => (useIsSSR() ? null : <afterHydration.Probe />);
      const App = () => (
        <SSRProvider>
          <ClientOnly />
        </SSRProvider>
      );

      container.innerHTML = renderToStringOnServer(<App />);

      expect(container.innerHTML).toBe('');

      root = mount(container, <App />, { hydrate: true, onRecoverableError });

      expect(afterHydration.renders).toEqual(clientMountRenders);
      expect(container.textContent).toBe('client');

      expect(errors).toEqual([]);
    });

    it('renders client-only components inside SSRProvider with "false" without re-rendering them (React 18+)', () => {
      const initial = createProbe();
      const late = createProbe();

      const App = (props: { showLate: boolean }) => (
        <SSRProvider>
          <initial.Probe />
          {props.showLate && <late.Probe />}
        </SSRProvider>
      );

      root = mount(container, <App showLate={false} />, { hydrate: false, onRecoverableError });

      expect(initial.renders).toEqual(clientMountRenders);

      root.render(<App showLate />);

      expect(late.renders).toEqual(clientMountRenders);
      expect(container.textContent).toBe('clientclient');

      expect(errors).toEqual([]);
    });

    it('keeps "true" during hydration when a component updates its own state while rendering', () => {
      const renders: boolean[] = [];

      // Render-phase state updates make React re-render the component before committing; that re-render must keep
      // matching the server markup.
      const Probe = () => {
        const isSSR = useIsSSR();
        const [count, setCount] = React.useState(0);

        if (count === 0) {
          setCount(1);
        }

        renders.push(isSSR);

        return <span id="probe">{isSSR ? 'server' : 'client'}</span>;
      };
      const App = () => (
        <SSRProvider>
          <Probe />
        </SSRProvider>
      );

      container.innerHTML = renderToStringOnServer(<App />);

      const serverNode = container.querySelector('#probe');

      expect(container.textContent).toBe('server');

      renders.length = 0;
      root = mount(container, <App />, { hydrate: true, onRecoverableError });

      // both passes of the hydration render see "true", then the component re-renders once with "false"
      expect(renders).toEqual([true, true, false]);
      expect(container.querySelector('#probe')).toBe(serverNode);
      expect(container.textContent).toBe('client');

      expect(errors).toEqual([]);
    });

    it('renders components outside of SSRProvider once with "false"', () => {
      const probe = createProbe();

      root = mount(container, <probe.Probe />, { hydrate: false, onRecoverableError });

      expect(probe.renders).toEqual([false]);
      expect(errors).toEqual([]);
    });

    // Selective hydration and StrictMode double rendering on mount need React 18+ `hydrateRoot()`
    const itWithHydrateRoot = reactDOMClient ? it : it.skip;

    itWithHydrateRoot('hydrates in StrictMode without mismatches', () => {
      const hydrated = createProbe();
      const late = createProbe();

      const App = (props: { showLate: boolean }) => (
        <React.StrictMode>
          <SSRProvider>
            <hydrated.Probe />
            {props.showLate && <late.Probe />}
          </SSRProvider>
        </React.StrictMode>
      );

      container.innerHTML = renderToStringOnServer(<App showLate={false} />);
      const serverNode = container.firstChild;

      hydrated.renders.length = 0;
      root = mount(container, <App showLate={false} />, { hydrate: true, onRecoverableError });

      expect(hydrated.renders[0]).toBe(true);
      expect(hydrated.renders[hydrated.renders.length - 1]).toBe(false);
      expect(container.firstChild).toBe(serverNode);
      expect(container.textContent).toBe('client');

      root.render(<App showLate />);

      expect(late.renders.every(isSSR => isSSR === false)).toBe(true);
      expect(container.textContent).toBe('clientclient');

      expect(errors).toEqual([]);
    });

    itWithHydrateRoot('returns "true" in a Suspense boundary hydrated after the rest of the app', async () => {
      const outer = createProbe();
      const inner = createProbe();

      let resolveInner!: () => void;
      const LazyInner = React.lazy(
        () =>
          new Promise<{ default: React.ComponentType }>(resolve => {
            resolveInner = () => resolve({ default: inner.Probe });
          }),
      );

      const App = (props: { Inner: React.ComponentType }) => (
        <SSRProvider>
          <outer.Probe />
          <React.Suspense fallback="loading">
            <props.Inner />
          </React.Suspense>
        </SSRProvider>
      );

      container.innerHTML = renderToStringOnServer(<App Inner={inner.Probe} />);
      const innerServerNode = container.querySelectorAll('span')[1];

      expect(container.textContent).toBe('serverserver');

      outer.renders.length = 0;
      inner.renders.length = 0;
      root = mount(container, <App Inner={LazyInner} />, { hydrate: true, onRecoverableError });

      // the outer part of the app is hydrated, while the Suspense boundary keeps the server markup
      expect(outer.renders).toEqual([true, false]);
      expect(inner.renders).toEqual([]);
      expect(container.textContent).toBe('clientserver');

      await act(async () => {
        resolveInner();
      });

      expect(inner.renders).toEqual([true, false]);
      expect(container.querySelectorAll('span')[1]).toBe(innerServerNode);
      expect(container.textContent).toBe('clientclient');

      expect(errors).toEqual([]);
    });
  });
});
