import {
  motionTokens,
  type AtomMotion,
  type MotionComponent,
  type MotionParam,
  type PresenceComponent,
  type PresenceMotion,
} from '@fluentui/react-motion';
import { createChoreographyComponent, createChoreographyPresenceComponent } from './createChoreographyComponent';
import { layer, resolveTargetElements, stagger } from './choreography';
import type {
  CreateStaggerOptions,
  CreateStaggerPresenceOptions,
  MotionLayer,
  StaggerParams,
  StaggerPresenceParams,
} from './types';

const DEFAULT_STAGGER_INTERVAL = motionTokens.durationUltraFast;
const DEFAULT_STAGGER_TARGET = ':scope > *';

/**
 * Creates a one-way staggered motion component that applies one item motion across all matched targets
 * inside the wrapped container element.
 *
 * Accepts either a static `AtomMotion | AtomMotion[]` or a per-item function receiving `{ element, index, count, ...params }`.
 */
export function createStaggerComponent<
  Params extends {
    [K in keyof Params]: K extends 'element' | 'index' | 'count' ? unknown : MotionParam;
  } = {},
>(
  itemMotion: (
    | AtomMotion
    | readonly AtomMotion[]
    | ((params: { element: Element; index: number; count: number } & Params) => AtomMotion | readonly AtomMotion[])
  ) &
    ((Params extends unknown ? keyof Params : never) & keyof StaggerParams extends never ? unknown : never) &
    ([Params extends { element?: infer E } ? (Element extends E ? true : false) : true] extends [true]
      ? unknown
      : never) &
    ([Params extends { index?: infer I } ? (number extends I ? true : false) : true] extends [true] ? unknown : never) &
    ([Params extends { count?: infer C } ? (number extends C ? true : false) : true] extends [true] ? unknown : never),
  options?: CreateStaggerOptions,
): MotionComponent<
  StaggerParams & {
    [K in keyof Params as Exclude<K, keyof StaggerParams | 'index' | 'count' | 'element'>]: Extract<
      Params[K],
      MotionParam
    >;
  }
> {
  const defaultStartInterval = options?.defaultStartInterval ?? DEFAULT_STAGGER_INTERVAL;
  const defaultOrder = options?.defaultOrder ?? 'forward';
  const defaultTarget = options?.defaultTarget ?? DEFAULT_STAGGER_TARGET;

  type ComponentParams = StaggerParams & {
    [K in keyof Params as Exclude<K, keyof StaggerParams | 'index' | 'count' | 'element'>]: Extract<
      Params[K],
      MotionParam
    >;
  };

  return createChoreographyComponent<ComponentParams>(
    ({ element, startInterval = defaultStartInterval, order = defaultOrder, target = defaultTarget, ...rest }) => {
      if (typeof itemMotion === 'function') {
        const targets = resolveTargetElements(target, {
          rootElement: element,
          resolveTarget: options?.resolveTarget,
        });
        const itemParams = rest as unknown as Params;
        const members = targets.map((targetElement, index) =>
          layer(
            targetElement,
            itemMotion({
              ...itemParams,
              element: targetElement,
              index,
              count: targets.length,
            }),
          ),
        );
        return stagger(members, { startInterval, order });
      }

      return stagger([layer(target, itemMotion)], { startInterval, order });
    },
    { resolveTarget: options?.resolveTarget },
  );
}

/**
 * Creates a bidirectional staggered presence component (with `.In` and `.Out` directional variants)
 * that applies one presence motion across all matched targets inside the wrapped container element.
 *
 * `.In` and `.Out` accept single-axis `StaggerParams` (`startInterval`, `order`, `target`) plus any custom item
 * parameters; on `.Out`, supplied `startInterval` and `order` map onto exit stagger timing while omitting them
 * preserves variant or factory exit defaults.
 *
 * Accepts either a static `PresenceMotion` or a per-item function receiving `{ element, index, count, ...params }`.
 */
export function createStaggerPresenceComponent<
  Params extends {
    [K in keyof Params]: K extends 'element' | 'index' | 'count' ? unknown : MotionParam;
  } = {},
>(
  itemMotion: (
    | PresenceMotion
    | ((params: { element: Element; index: number; count: number } & Params) => PresenceMotion)
  ) &
    ((Params extends unknown ? keyof Params : never) & keyof StaggerPresenceParams extends never ? unknown : never) &
    ([Params extends { element?: infer E } ? (Element extends E ? true : false) : true] extends [true]
      ? unknown
      : never) &
    ([Params extends { index?: infer I } ? (number extends I ? true : false) : true] extends [true] ? unknown : never) &
    ([Params extends { count?: infer C } ? (number extends C ? true : false) : true] extends [true] ? unknown : never),
  options?: CreateStaggerPresenceOptions,
): PresenceComponent<
  StaggerPresenceParams & {
    [K in keyof Params as Exclude<K, keyof StaggerPresenceParams | 'index' | 'count' | 'element'>]: Extract<
      Params[K],
      MotionParam
    >;
  },
  StaggerParams & {
    [K in keyof Params as Exclude<K, keyof StaggerPresenceParams | 'index' | 'count' | 'element'>]: Extract<
      Params[K],
      MotionParam
    >;
  },
  StaggerParams & {
    [K in keyof Params as Exclude<K, keyof StaggerPresenceParams | 'index' | 'count' | 'element'>]: Extract<
      Params[K],
      MotionParam
    >;
  }
> {
  const defaultStartInterval = options?.defaultStartInterval ?? DEFAULT_STAGGER_INTERVAL;
  const defaultOrder = options?.defaultOrder ?? 'forward';
  const defaultTarget = options?.defaultTarget ?? DEFAULT_STAGGER_TARGET;

  type CustomExtra = {
    [K in keyof Params as Exclude<K, keyof StaggerPresenceParams | 'index' | 'count' | 'element'>]: Extract<
      Params[K],
      MotionParam
    >;
  };
  type FullParams = StaggerPresenceParams & CustomExtra;
  type DirectionalParams = StaggerParams & CustomExtra;

  return createChoreographyPresenceComponent<FullParams, DirectionalParams, DirectionalParams>(
    ({ element, startInterval, exitStartInterval, order, exitOrder, target = defaultTarget, ...rest }) => {
      const resolvedStartInterval = startInterval ?? defaultStartInterval;
      const resolvedExitStartInterval =
        exitStartInterval ??
        (startInterval !== undefined ? startInterval : options?.defaultExitStartInterval ?? resolvedStartInterval);
      const resolvedOrder = order ?? defaultOrder;
      const resolvedExitOrder = exitOrder ?? (order !== undefined ? order : options?.defaultExitOrder ?? resolvedOrder);

      if (typeof itemMotion === 'function') {
        const targets = resolveTargetElements(target, {
          rootElement: element,
          resolveTarget: options?.resolveTarget,
        });
        const itemParams = rest as unknown as Params;
        const enterMembers: MotionLayer[] = [];
        const exitMembers: MotionLayer[] = [];

        targets.forEach((targetElement, index) => {
          const itemPresence = itemMotion({
            ...itemParams,
            element: targetElement,
            index,
            count: targets.length,
          });
          enterMembers.push(layer(targetElement, itemPresence.enter));
          exitMembers.push(layer(targetElement, itemPresence.exit));
        });

        return {
          enter: stagger(enterMembers, { startInterval: resolvedStartInterval, order: resolvedOrder }),
          exit: stagger(exitMembers, { startInterval: resolvedExitStartInterval, order: resolvedExitOrder }),
        };
      }

      return {
        enter: stagger([layer(target, itemMotion.enter)], {
          startInterval: resolvedStartInterval,
          order: resolvedOrder,
        }),
        exit: stagger([layer(target, itemMotion.exit)], {
          startInterval: resolvedExitStartInterval,
          order: resolvedExitOrder,
        }),
      };
    },
    {
      resolveTarget: options?.resolveTarget,
      mapInParams: params => {
        const {
          exitStartInterval: _ignoredExitStartInterval,
          exitOrder: _ignoredExitOrder,
          ...rest
        } = params as DirectionalParams & Partial<Pick<StaggerPresenceParams, 'exitStartInterval' | 'exitOrder'>>;
        return rest as FullParams;
      },
      mapOutParams: params => {
        const {
          startInterval,
          order,
          exitStartInterval: _ignoredExitStartInterval,
          exitOrder: _ignoredExitOrder,
          ...rest
        } = params as DirectionalParams & Partial<Pick<StaggerPresenceParams, 'exitStartInterval' | 'exitOrder'>>;
        return {
          ...rest,
          ...(startInterval !== undefined ? { exitStartInterval: startInterval } : {}),
          ...(order !== undefined ? { exitOrder: order } : {}),
        } as FullParams;
      },
    },
  );
}
