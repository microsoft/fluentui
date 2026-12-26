'use client';

import * as React from 'react';
import {
  useThemeClassName_unstable as useThemeClassName,
  useFluent_unstable as useFluent,
  usePortalMountNode as usePortalMountNodeContext,
} from '@fluentui/react-shared-contexts';
import { mergeClasses } from '@griffel/react';
import { applyFocusVisiblePolyfill } from '@fluentui/react-tabster';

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
  targetNode: HTMLElement | ShadowRoot | undefined;
  targetWindow: Window | null | undefined;
};
type UseElementFactory = (options: UseElementFactoryOptions) => HTMLDivElement | null;

/**
 * Applies the focus visible polyfill to the element of a portal.
 *
 * Heads up! Call it before the effect that removes the element. Its cleanup still needs the element, and would create it again.
 */
const usePortalFocusVisible = (element: HTMLDivElement | null, targetWindow: Window | null | undefined) => {
  React.useEffect(() => {
    if (element && targetWindow) {
      return applyFocusVisiblePolyfill(element, targetWindow);
    }
  }, [element, targetWindow]);
};

/**
 * Legacy element factory for React 17 and below. It's not safe for concurrent rendering.
 *
 * Creates a new element on a "document.body" to mount portals.
 */
const useLegacyElementFactory: UseElementFactory = options => {
  const { className, dir, targetNode, targetWindow } = options;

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
  }, [className, dir, targetElement]);

  usePortalFocusVisible(targetElement, targetWindow);

  React.useEffect(() => {
    return () => {
      targetElement?.remove();
    };
  }, [targetElement]);

  return targetElement;
};

const initializeElementFactory = (targetRoot: HTMLElement | ShadowRoot, elements: Set<HTMLDivElement>) => {
  let currentElement: HTMLDivElement | undefined = undefined;

  function get(forceCreation: boolean): HTMLDivElement | undefined {
    if (!currentElement && forceCreation) {
      currentElement = targetRoot.ownerDocument.createElement('div');
      targetRoot.appendChild(currentElement);
      elements.add(currentElement);
    }

    return currentElement;
  }

  function dispose() {
    if (currentElement) {
      currentElement.remove();
      elements.delete(currentElement);
      currentElement = undefined;
    }
  }

  return {
    get,
    dispose,
  };
};

/**
 * React adds its event listeners to the element of a new target while it renders, and that creates the element. If something
 * suspends, React can give up that render and start again with another proxy and another element. No effect runs for the first one.
 */
const removeUnusedElements = (elements: Set<HTMLDivElement>, usedElement?: HTMLDivElement) => {
  elements.forEach(element => {
    if (element !== usedElement && element.childNodes.length === 0) {
      element.remove();
      elements.delete(element);
    }
  });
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

  const { className, dir, targetNode, targetWindow } = options;

  const [elements] = React.useState(() => new Set<HTMLDivElement>());

  // Heads up!
  // Each proxy needs its own element. The event listeners of React work only with the proxy that they were added to.
  const elementFactory = React.useMemo(
    () => (targetNode === undefined || options.disabled ? null : initializeElementFactory(targetNode, elements)),
    [elements, targetNode, options.disabled],
  );

  const elementProxy = React.useMemo(() => {
    if (!elementFactory) {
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

        // Heads up!
        // We intercept the `remove()` method to remove the mount node only when portal has been unmounted already.
        if (property === 'remove') {
          const targetElement = elementFactory.get(false);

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

        const targetElement = elementFactory.get(true);
        const targetProperty = targetElement ? targetElement[property] : undefined;

        if (typeof targetProperty === 'function') {
          return targetProperty.bind(targetElement);
        }

        return targetProperty;
      },

      set(_, property: keyof HTMLDivElement | '_virtual' | 'focusVisible', value) {
        const ignoredProperty = property === '_virtual' || property === 'focusVisible';

        // We should use the `elementFactory.get(!ignoredProperty)`,
        // but TypeScript requires a literal `true` or `false` for the overload signature.
        // This workaround ensures the correct overload is called and avoids TypeScript errors.
        const targetElement = ignoredProperty ? elementFactory.get(false) : elementFactory.get(true);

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
  }, [elementFactory]);

  useInsertionEffect!(() => {
    if (!elementProxy) {
      return;
    }

    const classesToApply = className.split(' ').filter(Boolean);

    elementProxy.classList.add(...classesToApply);
    elementProxy.setAttribute('dir', dir);
    elementProxy.setAttribute('data-portal-node', 'true');

    return () => {
      elementProxy.classList.remove(...classesToApply);
      elementProxy.removeAttribute('dir');
    };
  }, [className, dir, elementProxy]);

  usePortalFocusVisible(elementProxy, targetWindow);

  React.useEffect(() => {
    return () => {
      elementProxy?.remove();
    };
  }, [elementProxy]);

  React.useEffect(() => {
    removeUnusedElements(elements, elementFactory?.get(false));
  }, [elements, elementFactory]);
  React.useEffect(() => () => removeUnusedElements(elements), [elements]);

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

  const classes = usePortalMountNodeStylesStyles();
  const themeClassName = useThemeClassName();

  const factoryOptions: UseElementFactoryOptions = {
    dir,
    disabled: options.disabled,

    className: mergeClasses(themeClassName, classes.root, options.className),
    targetNode: mountNode ?? targetDocument?.body,
    targetWindow: targetDocument?.defaultView,
  };

  return useElementFactory(factoryOptions);
};
