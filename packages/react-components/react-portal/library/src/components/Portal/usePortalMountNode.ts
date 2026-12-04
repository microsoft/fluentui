'use client';

import * as React from 'react';
import {
  useThemeClassName_unstable as useThemeClassName,
  useFluent_unstable as useFluent,
  usePortalMountNode as usePortalMountNodeContext,
} from '@fluentui/react-shared-contexts';
import { mergeClasses } from '@griffel/react';
import { useFocusVisible } from '@fluentui/react-tabster';

import { usePortalMountNodeStylesStyles } from './usePortalMountNodeStyles.styles';

const useInsertionEffect = (React as never)['useInsertion' + 'Effect'] as typeof React.useLayoutEffect | undefined;

export type UsePortalMountNodeOptions = {
  /**
   * Since hooks cannot be called conditionally use this flag to disable creating the node
   */
  disabled?: boolean;

  className?: string;
};

type UseElementFactoryOptions = {
  className: string;
  dir: string;
  disabled: boolean | undefined;
  // eslint-disable-next-line @typescript-eslint/no-deprecated
  focusVisibleRef: React.MutableRefObject<HTMLElement | null>;
  targetNode: HTMLElement | ShadowRoot | undefined;
};
type UseElementFactory = (options: UseElementFactoryOptions) => HTMLDivElement | null;

/**
 * Legacy element factory for React 17 and below. It's not safe for concurrent rendering.
 *
 * Creates a new element on a "document.body" to mount portals.
 */
const useLegacyElementFactory: UseElementFactory = options => {
  const { className, dir, focusVisibleRef, targetNode } = options;

  const targetElement = React.useMemo(() => {
    if (targetNode === undefined || options.disabled) {
      return null;
    }

    const element = targetNode.ownerDocument.createElement('div');
    targetNode.appendChild(element);

    return element;
  }, [targetNode, options.disabled]);

  // Heads up!
  // This useMemo() call is intentional for React 17 & below.
  //
  // We don't want to re-create the portal element when its attributes change. This also cannot not be done in an effect
  // because, changing the value of CSS variables after an initial mount will trigger interesting CSS side effects like
  // transitions.
  // eslint-disable-next-line react-hooks/void-use-memo
  React.useMemo(() => {
    if (!targetElement) {
      return;
    }

    // eslint-disable-next-line react-hooks/immutability
    targetElement.className = className;
    targetElement.setAttribute('dir', dir);
    targetElement.setAttribute('data-portal-node', 'true');

    // eslint-disable-next-line react-hooks/refs
    focusVisibleRef.current = targetElement;
  }, [className, dir, targetElement, focusVisibleRef]);

  React.useEffect(() => {
    return () => {
      targetElement?.remove();
    };
  }, [targetElement]);

  return targetElement;
};

const pendingMounts = new WeakMap<HTMLElement | ShadowRoot, Set<() => void>>();

const initializeElementFactory = () => {
  let currentElement: HTMLDivElement | undefined = undefined;
  let mountAnchor: Comment | undefined = undefined;
  let pendingMountsForRoot: Set<() => void> | undefined;
  let hasMounted = false;

  function connect() {
    hasMounted = true;
    const anchor = mountAnchor;
    mountAnchor = undefined;
    pendingMountsForRoot?.delete(connect);
    pendingMountsForRoot = undefined;
    if (currentElement) {
      anchor?.parentNode?.replaceChild(currentElement, anchor);
    }
  }

  function get(targetRoot: HTMLElement | ShadowRoot, forceCreation: boolean): HTMLDivElement | undefined {
    if (currentElement) {
      return currentElement;
    }

    if (forceCreation) {
      currentElement = targetRoot.ownerDocument.createElement('div');
      if (hasMounted) {
        targetRoot.appendChild(currentElement);
      } else {
        // Reserve render order even when nested portals commit child-first.
        mountAnchor = targetRoot.ownerDocument.createComment('');
        pendingMountsForRoot = pendingMounts.get(targetRoot);
        if (!pendingMountsForRoot) {
          pendingMountsForRoot = new Set();
          pendingMounts.set(targetRoot, pendingMountsForRoot);
        }
        pendingMountsForRoot.add(connect);
        targetRoot.appendChild(mountAnchor);
      }
    }

    return currentElement;
  }

  function prepareForInsertion(targetRoot: HTMLElement | ShadowRoot) {
    // Connection callbacks must see real sibling mounts, including later portals.
    const pending = pendingMounts.get(targetRoot);
    if (pending) {
      for (const connectSibling of pending) {
        if (connectSibling !== connect) {
          connectSibling();
        }
      }
    }
  }

  function mount(targetRoot: HTMLElement | ShadowRoot) {
    if (!currentElement) {
      hasMounted = true;
      get(targetRoot, true);
    } else if (!hasMounted) {
      connect();
    }
  }

  function getRootNode(targetRoot: HTMLElement | ShadowRoot, options?: GetRootNodeOptions): Node {
    const element = get(targetRoot, hasMounted);
    // Resource hoisting needs the logical root until the initial mount is attached.
    return hasMounted && element ? element.getRootNode(options) : targetRoot.getRootNode(options);
  }

  function dispose() {
    pendingMountsForRoot?.delete(connect);
    pendingMountsForRoot = undefined;
    mountAnchor?.remove();
    mountAnchor = undefined;
    if (currentElement) {
      currentElement.remove();
      currentElement = undefined;
    }
  }

  return {
    get,
    mount,
    prepareForInsertion,
    getRootNode,
    dispose,
  };
};

/**
 * This is a modern element factory for React 18 and above. It is safe for concurrent rendering.
 *
 * It abuses the fact that React will mount DOM once (unlike hooks), so by using a proxy we can intercept:
 * - the `remove()` method (we call it in `useEffect()`) and remove the element only when the portal is unmounted
 * - all other methods (and properties) will be called by React once a portal is mounted
 */
const useModernElementFactory: UseElementFactory = options => {
  'use no memo'; // justified: compiler would optimize dispose — manual opt-out to preserve runtime behavior

  const { className, dir, focusVisibleRef, targetNode } = options;

  const [elementFactory] = React.useState(initializeElementFactory);

  const elementProxy = React.useMemo(() => {
    if (targetNode === undefined || options.disabled) {
      return null;
    }

    return new Proxy({} as HTMLDivElement, {
      get(_, property: keyof HTMLDivElement) {
        // Heads up!
        // `createPortal()` performs a check for `nodeType` property to determine if the mount node is a valid DOM node
        // before mounting the portal. We hardcode the value to `Node.ELEMENT_NODE` to pass this check and avoid
        // premature node creation
        if (property === 'nodeType') {
          // Can't use the `Node.ELEMENT_NODE` as it's a browser API and  not available in all environments, e.g SSR
          return 1; // `Node.ELEMENT_NODE`
        }

        if (property === 'getRootNode') {
          return (rootOptions?: GetRootNodeOptions) => elementFactory.getRootNode(targetNode, rootOptions);
        }

        // Heads up!
        // We intercept the `remove()` method to remove the mount node only when portal has been unmounted already.
        if (property === 'remove') {
          const targetElement = elementFactory.get(targetNode, false);

          if (targetElement) {
            // If the mountElement has children, the portal is still mounted, otherwise we can dispose of it
            const portalHasNoChildren = targetElement.childNodes.length === 0;

            if (portalHasNoChildren) {
              elementFactory.dispose();
            }
          }

          return () => {
            // Always return a no-op function to avoid errors in the code
          };
        }

        const targetElement = elementFactory.get(targetNode, true);

        // Connect after the first child insertion, before the next sibling, so
        // observers avoid a separate record for that subtree and connection callbacks keep their order.
        if (targetElement && property === 'appendChild') {
          const appendChild = targetElement.appendChild.bind(targetElement);
          return <T extends Node>(child: T) => {
            elementFactory.prepareForInsertion(targetNode);
            const result = appendChild(child);
            elementFactory.mount(targetNode);
            return result;
          };
        }

        if (targetElement && property === 'insertBefore') {
          const insertBefore = targetElement.insertBefore.bind(targetElement);
          return <T extends Node>(child: T, reference: Node | null) => {
            elementFactory.prepareForInsertion(targetNode);
            const result = insertBefore(child, reference);
            elementFactory.mount(targetNode);
            return result;
          };
        }

        const targetProperty = targetElement ? targetElement[property] : undefined;

        if (typeof targetProperty === 'function') {
          return targetProperty.bind(targetElement);
        }

        return targetProperty;
      },

      set(_, property: keyof HTMLDivElement | '_virtual' | 'focusVisible', value) {
        const ignoredProperty = property === '_virtual' || property === 'focusVisible';

        // We should use the `elementFactory.get(targetNode, !ignoredProperty)`,
        // but TypeScript requires a literal `true` or `false` for the overload signature.
        // This workaround ensures the correct overload is called and avoids TypeScript errors.
        const targetElement = ignoredProperty
          ? elementFactory.get(targetNode, false)
          : elementFactory.get(targetNode, true);

        if (ignoredProperty && !targetElement) {
          // We ignore the `_virtual` and `focusVisible` properties to avoid conflicts with the proxy
          return true;
        }

        if (targetElement) {
          Object.assign(targetElement, { [property]: value });
          return true;
        }

        return false;
      },
    });
  }, [elementFactory, targetNode, options.disabled]);

  useInsertionEffect!(() => {
    if (!elementProxy || targetNode === undefined) {
      return;
    }

    // No child insertion occurs for an empty portal.
    elementFactory.mount(targetNode);

    const classesToApply = className.split(' ').filter(Boolean);

    elementProxy.classList.add(...classesToApply);
    elementProxy.setAttribute('dir', dir);
    elementProxy.setAttribute('data-portal-node', 'true');

    focusVisibleRef.current = elementProxy;

    return () => {
      elementProxy.classList.remove(...classesToApply);
      elementProxy.removeAttribute('dir');
    };
  }, [className, dir, elementFactory, elementProxy, focusVisibleRef, targetNode]);

  React.useEffect(() => {
    return () => {
      elementProxy?.remove();
    };
  }, [elementProxy]);

  return elementProxy;
};

/**
 * Element factory based on the React version.
 *
 * React 17 and below:
 * - useLegacyElementFactory
 *
 * React 18 and above:
 * - useModernElementFactory
 */
const useElementFactory = useInsertionEffect ? useModernElementFactory : useLegacyElementFactory;

/**
 * Creates a new element on a "document.body" to mount portals.
 */
export const usePortalMountNode = (options: UsePortalMountNodeOptions): HTMLElement | null => {
  ('use no memo'); // justified: compiler would optimize usePortalMountNode — manual opt-out to preserve runtime behavior

  const { targetDocument, dir } = useFluent();
  const mountNode = usePortalMountNodeContext();

  // eslint-disable-next-line @typescript-eslint/no-deprecated
  const focusVisibleRef = useFocusVisible<HTMLDivElement>() as React.MutableRefObject<HTMLElement | null>;
  const classes = usePortalMountNodeStylesStyles();
  const themeClassName = useThemeClassName();

  const factoryOptions: UseElementFactoryOptions = {
    dir,
    disabled: options.disabled,
    focusVisibleRef,

    className: mergeClasses(themeClassName, classes.root, options.className),
    targetNode: mountNode ?? targetDocument?.body,
  };

  return useElementFactory(factoryOptions);
};
