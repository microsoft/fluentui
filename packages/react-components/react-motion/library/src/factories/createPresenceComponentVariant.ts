import type { MotionParam, PresenceMotionFn } from '../types';
import { stripUndefined } from '../utils/stripUndefined';
import type { PresenceComponent, PresenceComponentConfig } from './createPresenceComponent';
import {
  PRESENCE_COMPONENT_CONFIG,
  PRESENCE_MOTION_DEFINITION,
  createPresenceComponent,
} from './createPresenceComponent';

type PresenceComponentWithConfig<
  MotionParams extends Record<string, MotionParam>,
  InParams extends Record<string, MotionParam>,
  OutParams extends Record<string, MotionParam>,
> = PresenceComponent<MotionParams, InParams, OutParams> & {
  [PRESENCE_COMPONENT_CONFIG]?: PresenceComponentConfig<MotionParams, InParams, OutParams>;
};

function defaultMergeParams<MotionParams extends Record<string, MotionParam>>(
  defaults: Partial<MotionParams>,
  overrides: Partial<MotionParams>,
): Partial<MotionParams> {
  return { ...defaults, ...stripUndefined<MotionParams>(overrides) };
}

/**
 * Create a variant function that wraps a presence function to customize it.
 * The new presence function has the supplied variant params as defaults,
 * but these can still be overridden by runtime params when the new function is called.
 * Own `undefined` properties in `variantParams` and `runtimeParams` are ignored so
 * forwarding optional props preserves configured defaults.
 *
 * @internal
 */
export function createPresenceFnVariant<MotionParams extends Record<string, MotionParam> = {}>(
  presenceFn: PresenceMotionFn<MotionParams>,
  variantParams: Partial<MotionParams>,
): typeof presenceFn {
  const cleanVariantParams = stripUndefined<MotionParams>(variantParams);
  const variantFn: typeof presenceFn = ({ element, ...runtimeParams }) =>
    presenceFn({
      ...cleanVariantParams,
      ...stripUndefined<MotionParams>(runtimeParams as unknown as Partial<MotionParams>),
      element,
    } as { element: HTMLElement } & MotionParams);
  return variantFn;
}

/**
 * Create a new presence component based on another presence component,
 * using the provided variant parameters as defaults.
 *
 * @param component - A component created by `createPresenceComponent`.
 * @param variantParams - An object containing the variant parameters to be used as defaults.
 * The variant parameters should match the type of the component's motion parameters.
 * @returns A new presence component that uses the provided variant parameters as defaults.
 * The new component can still accept runtime parameters that override the defaults.
 */
export function createPresenceComponentVariant<
  MotionParams extends Record<string, MotionParam> = {},
  InParams extends Record<string, MotionParam> = MotionParams,
  OutParams extends Record<string, MotionParam> = MotionParams,
>(
  component: PresenceComponent<MotionParams, InParams, OutParams>,
  variantParams: Partial<MotionParams>,
): PresenceComponent<MotionParams, InParams, OutParams> {
  const config = (component as PresenceComponentWithConfig<MotionParams, InParams, OutParams>)[
    PRESENCE_COMPONENT_CONFIG
  ];

  if (!config?.options) {
    const originalFn = component[PRESENCE_MOTION_DEFINITION];
    // The variant params become new defaults, but they can still be overridden by runtime params.
    const variantFn = createPresenceFnVariant(originalFn, variantParams);
    return createPresenceComponent(variantFn) as unknown as PresenceComponent<MotionParams, InParams, OutParams>;
  }

  const { baseFn, defaults, options } = config;
  const merge = options.mergeParams ?? defaultMergeParams;
  const nextDefaults = merge(defaults, stripUndefined<MotionParams>(variantParams));

  const variantFn: PresenceMotionFn<MotionParams> = ({ element, ...runtimeParams }) =>
    baseFn({
      ...merge(nextDefaults, stripUndefined<MotionParams>(runtimeParams as unknown as Partial<MotionParams>)),
      element,
    } as { element: HTMLElement } & MotionParams);

  // `variantFn` already applies `merge(nextDefaults, runtimeParams)`, so clear `mergeParams`
  // when passing the snapshotted options to `createPresenceComponent` and attach the full flattened
  // config for further variants.
  const variantComponent = createPresenceComponent<MotionParams, InParams, OutParams>(variantFn, {
    ...options,
    mergeParams: undefined,
  });

  (variantComponent as PresenceComponentWithConfig<MotionParams, InParams, OutParams>)[PRESENCE_COMPONENT_CONFIG] = {
    baseFn,
    defaults: nextDefaults,
    options,
  };

  return variantComponent;
}
