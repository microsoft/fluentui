import * as React from 'react';
import { render } from '@testing-library/react';
import { renderHook } from '@testing-library/react-hooks';
import { isConformant } from '../../testing/isConformant';
import { Provider } from './Provider';
import { useProviderContext } from './useProviderContext';
import { useProviderContextValues } from './useProviderContextValues';
import type { ProviderState } from './Provider.types';

describe('Provider', () => {
  isConformant({
    Component: Provider,
    displayName: 'Provider',
    disabledTests: ['component-handles-classname', 'component-has-root-ref', 'component-handles-ref'],
  });

  const TestComponent = ({ children }: { children?: React.ReactNode }) => {
    const context = useProviderContext();

    return <div dir={context.dir}>{children}</div>;
  };

  it('renders a default state', () => {
    const result = render(
      <Provider>
        <TestComponent>Content</TestComponent>
      </Provider>,
    );
    expect(result.container).toHaveTextContent('Content');
    expect(result.container.firstChild).toHaveAttribute('dir', 'ltr');
  });

  it('renders with custom props', () => {
    const result = render(
      <Provider dir="rtl">
        <TestComponent>Content</TestComponent>
      </Provider>,
    );
    expect(result.container).toHaveTextContent('Content');
    expect(result.container.firstChild).toHaveAttribute('dir', 'rtl');
  });

  it('provides targetDocument to its children', () => {
    const targetDocument = document.implementation.createHTMLDocument('target');
    let context: ReturnType<typeof useProviderContext> | undefined;
    const ContextConsumer = () => {
      context = useProviderContext();
      return null;
    };

    render(
      <Provider dir="rtl" targetDocument={targetDocument}>
        <ContextConsumer />
      </Provider>,
    );

    expect(context).toEqual({ dir: 'rtl', targetDocument });
  });

  it('inherits dir and targetDocument from a parent Provider', () => {
    const targetDocument = document.implementation.createHTMLDocument('target');
    let context: ReturnType<typeof useProviderContext> | undefined;
    const ContextConsumer = () => {
      context = useProviderContext();
      return null;
    };

    render(
      <Provider dir="rtl" targetDocument={targetDocument}>
        <Provider>
          <ContextConsumer />
        </Provider>
      </Provider>,
    );

    expect(context).toEqual({ dir: 'rtl', targetDocument });
  });

  it('renders no wrapper element and no FluentProvider styles', () => {
    const styleCount = document.head.querySelectorAll('style').length;
    const result = render(
      <Provider dir="rtl">
        <span>First</span>
        <span>Second</span>
      </Provider>,
    );

    expect(result.container.innerHTML).toBe('<span>First</span><span>Second</span>');
    expect(document.head.querySelectorAll('style')).toHaveLength(styleCount);
  });

  it('returns only the provider context value from useProviderContextValues', () => {
    const state = { dir: 'rtl', targetDocument: document } as ProviderState;
    const { result, rerender } = renderHook(() => useProviderContextValues(state));
    const contextValues = result.current;

    expect(contextValues).toEqual({ provider: { dir: 'rtl', targetDocument: document } });

    rerender();
    expect(result.current.provider).toBe(contextValues.provider);
  });
});
