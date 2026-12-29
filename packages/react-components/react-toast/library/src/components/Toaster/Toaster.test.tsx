import * as React from 'react';
import { createPortal } from 'react-dom';
import { act, fireEvent, render } from '@testing-library/react';
import { Toaster } from './Toaster';
import type { Slot } from '@fluentui/react-utilities';
import { Toast } from '../Toast';
import { ToastTitle } from '../ToastTitle';
import { ToastBody } from '../ToastBody';
import { useToastController } from '../../state';
import { isConformant } from '../../testing/isConformant';
import type { ToasterProps } from './Toaster.types';

describe('Toaster', () => {
  const testid = 'test';
  isConformant<ToasterProps>({
    Component: Toaster,
    displayName: 'Toaster',
    requiredProps: { 'data-testid': testid } as ToasterProps,
    getTargetElement: result => result.getByTestId(testid),
    disabledTests: [
      // The component does not forward refs
      'component-has-root-ref',
      'component-handles-ref',
      // FIXME: can't find a way to dispatch a toast during a conformance test
      'component-has-static-classnames-object',
      'component-handles-classname',
      'make-styles-overrides-win',
    ],
  });

  it('renders a default state', () => {
    const result = render(<Toaster />);
    expect(result.container).toMatchSnapshot();
  });

  it('should not write the position styles into the style prop', () => {
    const style = { zIndex: 5 };
    let dispatchToast: ReturnType<typeof useToastController>['dispatchToast'];
    const Test = () => {
      dispatchToast = useToastController().dispatchToast;
      return <Toaster style={style} />;
    };
    const { baseElement } = render(<Test />);

    act(() => {
      dispatchToast('first toast', { position: 'bottom-end', timeout: -1 });
    });
    // The Toaster renders again with the same style object, which React freezes in development
    act(() => {
      dispatchToast('second toast', { position: 'bottom-end', timeout: -1 });
    });

    const toaster = baseElement.querySelector<HTMLElement>('[data-toaster-position="bottom-end"]');

    expect(style).toEqual({ zIndex: 5 });
    expect(toaster?.style.zIndex).toBe('5');
    expect(toaster?.style.right).toBe('20px');
  });

  it('applies the root option of dispatchToast/updateToast to the toast root without leaking it as a DOM attribute', () => {
    const toasterId = 'toaster';
    const toastId = 'toast';
    let controller: ReturnType<typeof useToastController> | undefined;
    const Example = () => {
      controller = useToastController(toasterId);
      return <Toaster toasterId={toasterId} />;
    };
    const { getByRole } = render(<Example />);

    act(() => {
      controller!.dispatchToast(<Toast>Toast</Toast>, {
        toastId,
        timeout: -1,
        root: { className: 'dispatched', 'data-testid': 'dispatched' } as React.HTMLAttributes<HTMLDivElement>,
      });
    });

    let toastRoot = getByRole('listitem');
    expect(toastRoot.classList.contains('dispatched')).toBe(true);
    expect(toastRoot.getAttribute('data-testid')).toBe('dispatched');
    expect(toastRoot.hasAttribute('root')).toBe(false);

    act(() => {
      controller!.updateToast({
        toastId,
        root: { className: 'updated', 'data-testid': 'updated' } as React.HTMLAttributes<HTMLDivElement>,
      });
    });

    toastRoot = getByRole('listitem');
    expect(toastRoot.classList.contains('updated')).toBe(true);
    expect(toastRoot.getAttribute('data-testid')).toBe('updated');
    expect(toastRoot.hasAttribute('root')).toBe(false);
  });

  const shorthandRoots: [string, () => unknown][] = [
    ['JSX', () => <span data-testid="custom">Custom</span>],
    ['string', () => 'Custom'],
    ['number', () => 42],
    ['array', () => ['Custom', <span key="custom">Custom</span>]],
    ['Set', () => new Set(['Custom'])],
    [
      'generator',
      () =>
        (function* () {
          yield 'Custom';
        })(),
    ],
    [
      'object with an own Symbol.iterator',
      () => ({
        *[Symbol.iterator]() {
          yield 'Custom';
        },
      }),
    ],
  ];

  it.each(
    shorthandRoots.flatMap(([name, createRoot]) =>
      (['dispatch', 'update'] as const).map(action => [name, action, createRoot] as const),
    ),
  )(
    'ignores a %s shorthand root option (%s), keeping the toast content, a11y, ref and handlers',
    (_, action, createRoot) => {
      const toasterId = 'toaster';
      const toastId = 'toast';
      const announce = jest.fn();
      const onStatusChange = jest.fn();
      const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
      const root = createRoot() as Slot<'div'>;
      let controller: ReturnType<typeof useToastController> | undefined;
      const Example = () => {
        controller = useToastController(toasterId);
        return <Toaster toasterId={toasterId} announce={announce} />;
      };
      const { getByRole, queryByTestId } = render(<Example />);

      act(() => {
        controller!.dispatchToast(
          <Toast>
            <ToastTitle>Title</ToastTitle>
            <ToastBody>Body</ToastBody>
          </Toast>,
          { toastId, timeout: -1, onStatusChange, root: action === 'dispatch' ? root : undefined },
        );
      });
      if (action === 'update') {
        act(() => {
          controller!.updateToast({ toastId, root });
        });
      }

      const toastRoot = getByRole('listitem');
      expect(toastRoot.textContent).toBe('TitleBody');
      expect(queryByTestId('custom')).toBeNull();
      expect(toastRoot.getAttribute('tabindex')).toBe('0');
      expect(toastRoot.hasAttribute('data-tabster')).toBe(true);
      expect(toastRoot.ownerDocument.getElementById(toastRoot.getAttribute('aria-labelledby')!)?.textContent).toBe(
        'Title',
      );
      expect(toastRoot.ownerDocument.getElementById(toastRoot.getAttribute('aria-describedby')!)?.textContent).toBe(
        'Body',
      );
      // the toast reads its text content through the root ref
      expect(announce).toHaveBeenLastCalledWith('TitleBody', expect.anything());
      expect(consoleError).not.toHaveBeenCalled();
      consoleError.mockRestore();

      fireEvent.keyDown(toastRoot, { key: 'Delete' });
      expect(onStatusChange).toHaveBeenCalledWith(null, expect.objectContaining({ status: 'dismissed' }));
    },
  );

  it.each(['dispatch', 'update'] as const)(
    'keeps the enumerable props of an iterable root option (%s) as slot props',
    action => {
      const toasterId = 'toaster';
      const toastId = 'toast';
      const onStatusChange = jest.fn();
      const root = {
        className: 'iterable',
        *[Symbol.iterator]() {
          yield 'Custom';
        },
      } as Slot<'div'>;
      let controller: ReturnType<typeof useToastController> | undefined;
      const Example = () => {
        controller = useToastController(toasterId);
        return <Toaster toasterId={toasterId} />;
      };
      const { getByRole } = render(<Example />);

      act(() => {
        controller!.dispatchToast(<Toast>Toast</Toast>, {
          toastId,
          timeout: -1,
          onStatusChange,
          root: action === 'dispatch' ? root : undefined,
        });
      });
      if (action === 'update') {
        act(() => {
          controller!.updateToast({ toastId, root });
        });
      }

      const toastRoot = getByRole('listitem');
      expect(toastRoot.classList.contains('iterable')).toBe(true);
      expect(toastRoot.textContent).toBe('Toast');
      expect(toastRoot.getAttribute('tabindex')).toBe('0');

      fireEvent.keyDown(toastRoot, { key: 'Delete' });
      expect(onStatusChange).toHaveBeenCalledWith(null, expect.objectContaining({ status: 'dismissed' }));
    },
  );

  it.each(['dispatch', 'update'] as const)(
    'does not apply dangerouslySetInnerHTML from the root option (%s)',
    action => {
      const toasterId = 'toaster';
      const toastId = 'toast';
      const root = { dangerouslySetInnerHTML: { __html: '<b>injected</b>' } } as React.HTMLAttributes<HTMLDivElement>;
      let controller: ReturnType<typeof useToastController> | undefined;
      const Example = () => {
        controller = useToastController(toasterId);
        return <Toaster toasterId={toasterId} />;
      };
      const { getByRole } = render(<Example />);

      act(() => {
        controller!.dispatchToast(<Toast>Toast</Toast>, {
          toastId,
          timeout: -1,
          root: action === 'dispatch' ? root : undefined,
        });
      });
      if (action === 'update') {
        act(() => {
          controller!.updateToast({ toastId, root });
        });
      }

      const toastRoot = getByRole('listitem');
      expect(toastRoot.textContent).toBe('Toast');
      expect(toastRoot.querySelector('b')).toBeNull();
    },
  );

  it.each(['dispatch', 'update'] as const)(
    'invokes inherited onKeyDown/onMouseEnter of a class instance root option on the instance (%s)',
    action => {
      const toasterId = 'toaster';
      const toastId = 'toast';
      const onStatusChange = jest.fn();
      const calls: [string, unknown][] = [];
      class RootProps {
        public className = 'instance';
        public onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
          calls.push([`keyDown:${e.key}`, this]);
        }
        public onMouseEnter() {
          calls.push(['mouseEnter', this]);
        }
      }
      const root = new RootProps() as Slot<'div'>;
      let controller: ReturnType<typeof useToastController> | undefined;
      const Example = () => {
        controller = useToastController(toasterId);
        return <Toaster toasterId={toasterId} />;
      };
      const { getByRole } = render(<Example />);

      act(() => {
        controller!.dispatchToast(<Toast>Toast</Toast>, {
          toastId,
          timeout: -1,
          onStatusChange,
          root: action === 'dispatch' ? root : undefined,
        });
      });
      if (action === 'update') {
        act(() => {
          controller!.updateToast({ toastId, root });
        });
      }

      const toastRoot = getByRole('listitem');
      expect(toastRoot.classList.contains('instance')).toBe(true);

      fireEvent.mouseEnter(toastRoot);
      fireEvent.keyDown(toastRoot, { key: 'Delete' });
      expect(calls).toEqual([
        ['mouseEnter', root],
        ['keyDown:Delete', root],
      ]);
      // the internal keyboard handling is kept
      expect(onStatusChange).toHaveBeenCalledWith(null, expect.objectContaining({ status: 'dismissed' }));
    },
  );

  const reactObjectRoots: [string, () => unknown][] = [
    ['memo', () => React.memo(() => <span data-testid="custom">Custom</span>)],
    ['forwardRef', () => React.forwardRef(() => <span data-testid="custom">Custom</span>)],
    [
      'lazy',
      () =>
        React.lazy(
          () =>
            new Promise<never>(() => {
              // never resolves
            }),
        ),
    ],
    ['context', () => React.createContext(undefined)],
  ];

  it.each(
    reactObjectRoots.flatMap(([name, createRoot]) =>
      (['dispatch', 'update'] as const).map(action => [name, action, createRoot] as const),
    ),
  )('ignores a React %s object root option (%s), keeping the toast content', (_, action, createRoot) => {
    const toasterId = 'toaster';
    const toastId = 'toast';
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const root = createRoot() as Slot<'div'>;
    let controller: ReturnType<typeof useToastController> | undefined;
    const Example = () => {
      controller = useToastController(toasterId);
      return <Toaster toasterId={toasterId} />;
    };
    const { getByRole, queryByTestId } = render(<Example />);

    act(() => {
      controller!.dispatchToast(<Toast>Toast</Toast>, {
        toastId,
        timeout: -1,
        root: action === 'dispatch' ? root : undefined,
      });
    });
    if (action === 'update') {
      act(() => {
        controller!.updateToast({ toastId, root });
      });
    }

    const toastRoot = getByRole('listitem');
    expect(toastRoot.textContent).toBe('Toast');
    expect(queryByTestId('custom')).toBeNull();
    expect(toastRoot.getAttribute('tabindex')).toBe('0');
    expect(toastRoot.hasAttribute('type')).toBe(false);
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('does not copy the dangerouslySetInnerHTML Toaster prop onto the toast root', () => {
    const toasterId = 'toaster';
    let controller: ReturnType<typeof useToastController> | undefined;
    const Example = () => {
      controller = useToastController(toasterId);
      return <Toaster toasterId={toasterId} dangerouslySetInnerHTML={{ __html: '<b>injected</b>' }} />;
    };
    const { getByRole } = render(<Example />);

    act(() => {
      controller!.dispatchToast(<Toast>Toast</Toast>, { timeout: -1 });
    });

    const toastRoot = getByRole('listitem');
    expect(toastRoot.textContent).toBe('Toast');
    expect(toastRoot.querySelector('b')).toBeNull();
  });

  it('does not render a top-level root Toaster prop as a DOM attribute', () => {
    const toasterId = 'toaster';
    let controller: ReturnType<typeof useToastController> | undefined;
    const toasterProps = { toasterId, root: { className: 'toaster-root' } } as ToasterProps;
    const Example = () => {
      controller = useToastController(toasterId);
      return <Toaster {...toasterProps} />;
    };
    const { getByRole } = render(<Example />);

    act(() => {
      controller!.dispatchToast(<Toast>Toast</Toast>, {
        timeout: -1,
        root: { className: 'dispatched' } as React.HTMLAttributes<HTMLDivElement>,
      });
    });

    const toastRoot = getByRole('listitem');
    expect(toastRoot.classList.contains('dispatched')).toBe(true);
    expect(toastRoot.hasAttribute('root')).toBe(false);
  });

  it.each(['dispatch', 'update'] as const)(
    'only applies the children of a portal root option (%s) to the toast root',
    action => {
      const toasterId = 'toaster';
      const toastId = 'toast';
      const onStatusChange = jest.fn();
      const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
      const root = createPortal(<span>Portal</span>, document.createElement('div'));
      let controller: ReturnType<typeof useToastController> | undefined;
      const Example = () => {
        controller = useToastController(toasterId);
        return <Toaster toasterId={toasterId} />;
      };
      const { getByRole } = render(<Example />);

      act(() => {
        controller!.dispatchToast(<Toast>Toast</Toast>, {
          toastId,
          timeout: -1,
          onStatusChange,
          root: action === 'dispatch' ? root : undefined,
        });
      });
      if (action === 'update') {
        act(() => {
          controller!.updateToast({ toastId, root });
        });
      }

      const toastRoot = getByRole('listitem');
      expect(toastRoot.textContent).toBe('Portal');
      expect(toastRoot.hasAttribute('containerinfo')).toBe(false);
      expect(toastRoot.getAttribute('tabindex')).toBe('0');
      expect(consoleError).not.toHaveBeenCalled();

      fireEvent.keyDown(toastRoot, { key: 'Delete' });
      expect(onStatusChange).toHaveBeenCalledWith(null, expect.objectContaining({ status: 'dismissed' }));
      consoleError.mockRestore();
    },
  );

  const renderToastWithToasterHandler = (handlerName: string) => {
    const toasterId = 'toaster';
    const currentTargets: EventTarget[] = [];
    const handler = jest.fn((e: React.SyntheticEvent) => currentTargets.push(e.currentTarget));
    let controller: ReturnType<typeof useToastController> | undefined;
    const toasterProps = { toasterId, className: 'toaster', 'data-toaster': 'true', [handlerName]: handler };
    const Example = () => {
      controller = useToastController(toasterId);
      return <Toaster {...(toasterProps as ToasterProps)} />;
    };
    const result = render(<Example />);

    act(() => {
      controller!.dispatchToast(<Toast>Toast</Toast>, { timeout: -1 });
    });

    const toastRoot = result.getByRole('listitem');
    expect(toastRoot.classList.contains('toaster')).toBe(true);
    expect(toastRoot.getAttribute('data-toaster')).toBe('true');

    return { handler, currentTargets, toastRoot, toasterList: result.getByRole('list') };
  };

  it.each([
    ['onKeyUpCapture', (element: Element) => fireEvent.keyUp(element, { key: 'a' })],
    ['onPointerDownCapture', (element: Element) => fireEvent.pointerDown(element)],
    ['onDoubleClickCapture', (element: Element) => fireEvent.doubleClick(element)],
    ['onMouseOverCapture', (element: Element) => fireEvent.mouseOver(element)],
  ] as const)('does not apply the non-native %s Toaster handler to the toasts', (handlerName, fire) => {
    const { handler, toastRoot } = renderToastWithToasterHandler(handlerName);

    fire(toastRoot);
    expect(handler).not.toHaveBeenCalled();
  });

  it.each([
    ['onClick', (element: Element) => fireEvent.click(element)],
    ['onKeyUp', (element: Element) => fireEvent.keyUp(element, { key: 'a' })],
    ['onKeyDownCapture', (element: Element) => fireEvent.keyDown(element, { key: 'a' })],
    ['onClickCapture', (element: Element) => fireEvent.click(element)],
  ] as const)('applies the native %s Toaster handler to the toasts as well as the toaster', (handlerName, fire) => {
    const { handler, currentTargets, toastRoot, toasterList } = renderToastWithToasterHandler(handlerName);

    fire(toastRoot);
    expect(handler).toHaveBeenCalledTimes(2);
    expect(currentTargets).toEqual(expect.arrayContaining([toastRoot, toasterList]));
  });

  it('applies the ref of a JSX root option of dispatchToast/updateToast and keeps the toast root ref', () => {
    const toasterId = 'toaster';
    const toastId = 'toast';
    const announce = jest.fn();
    const dispatchRef = React.createRef<HTMLDivElement>();
    const updateRef = React.createRef<HTMLDivElement>();
    let controller: ReturnType<typeof useToastController> | undefined;
    const Example = () => {
      controller = useToastController(toasterId);
      return <Toaster toasterId={toasterId} announce={announce} />;
    };
    const { getByRole } = render(<Example />);

    act(() => {
      controller!.dispatchToast(<Toast>Toast</Toast>, {
        toastId,
        timeout: -1,
        root: (<div ref={dispatchRef} />) as Slot<'div'>,
      });
    });

    expect(getByRole('listitem').textContent).toBe('Toast');
    expect(dispatchRef.current).toBe(getByRole('listitem'));
    // the toast reads its text content through the root ref
    expect(announce).toHaveBeenLastCalledWith('Toast', expect.anything());

    act(() => {
      controller!.updateToast({
        toastId,
        content: <Toast>Updated</Toast>,
        root: (<div ref={updateRef} />) as Slot<'div'>,
      });
    });

    expect(getByRole('listitem').textContent).toBe('Updated');
    expect(updateRef.current).toBe(getByRole('listitem'));
    expect(dispatchRef.current).toBeNull();
    expect(announce).toHaveBeenLastCalledWith('Updated', expect.anything());
  });

  it('applies the Toaster settings, lifecycle options and native div props to the toasts', () => {
    const toasterId = 'toaster';
    const announce = jest.fn();
    const onStatusChange = jest.fn();
    const onClick = jest.fn();
    let controller: ReturnType<typeof useToastController> | undefined;
    const toasterProps = {
      toasterId,
      announce,
      position: 'top-end',
      className: 'toaster',
      title: 'Toaster title',
      'aria-label': 'Toaster label',
      'data-toaster': 'true',
      onClick,
      // not typed on Toaster, but used as defaults for the toasts
      politeness: 'assertive',
      onStatusChange,
    } as ToasterProps;
    const Example = () => {
      controller = useToastController(toasterId);
      return <Toaster {...toasterProps} />;
    };
    const { getByRole } = render(<Example />);

    act(() => {
      controller!.dispatchToast(<Toast>Toast</Toast>, { timeout: -1, intent: 'info' });
    });

    const toastRoot = getByRole('listitem');
    expect(getByRole('list').getAttribute('data-toaster-position')).toBe('top-end');
    expect(toastRoot.classList.contains('toaster')).toBe(true);
    expect(toastRoot.getAttribute('title')).toBe('Toaster title');
    expect(toastRoot.getAttribute('aria-label')).toBe('Toaster label');
    expect(toastRoot.getAttribute('data-toaster')).toBe('true');
    expect(announce).toHaveBeenLastCalledWith('Toast', { politeness: 'assertive' });
    expect(onStatusChange).toHaveBeenCalledWith(null, expect.objectContaining({ status: 'queued' }));

    fireEvent.click(toastRoot);
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('does not apply non-native Toaster props to the toasts', () => {
    const toasterId = 'toaster';
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    let controller: ReturnType<typeof useToastController> | undefined;
    const toasterProps = {
      toasterId,
      inert: true,
      nonce: 'nonce',
      enterKeyHint: 'done',
      onTransitionEnd: jest.fn(),
      untypedProp: 'value',
    } as ToasterProps;
    const Example = () => {
      controller = useToastController(toasterId);
      return <Toaster {...toasterProps} />;
    };
    const { getByRole } = render(<Example />);

    act(() => {
      controller!.dispatchToast(<Toast>Toast</Toast>, { timeout: -1 });
    });

    const toastRoot = getByRole('listitem');
    expect(toastRoot.hasAttribute('inert')).toBe(false);
    expect(toastRoot.hasAttribute('nonce')).toBe(false);
    expect(toastRoot.hasAttribute('enterkeyhint')).toBe(false);
    expect(toastRoot.hasAttribute('untypedprop')).toBe(false);
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('keeps the initial native Toaster props for toasts dispatched after a rerender', () => {
    const toasterId = 'toaster';
    let controller: ReturnType<typeof useToastController> | undefined;
    const Example = (props: Partial<ToasterProps> & { inert?: boolean }) => {
      controller = useToastController(toasterId);
      return <Toaster toasterId={toasterId} {...(props as ToasterProps)} />;
    };
    const { getByRole, rerender } = render(<Example className="initial" inert />);
    rerender(<Example className="updated" inert={false} />);

    act(() => {
      controller!.dispatchToast(<Toast>Toast</Toast>, { timeout: -1 });
    });

    const toastRoot = getByRole('listitem');
    expect(toastRoot.hasAttribute('inert')).toBe(false);
    expect((toastRoot as HTMLElement & { inert?: boolean }).inert).not.toBe(true);
    // toaster options are only read on mount
    expect(toastRoot.classList.contains('initial')).toBe(true);
    expect(toastRoot.classList.contains('updated')).toBe(false);
  });
});
