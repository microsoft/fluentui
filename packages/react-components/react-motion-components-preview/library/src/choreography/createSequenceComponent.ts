import type { MotionComponent, MotionParam } from '@fluentui/react-motion';
import { sequence } from './choreography';
import { createChoreographyComponent } from './createChoreographyComponent';
import type { ChoreographyMotion, CreateSequenceOptions, SequenceParams } from './types';

/**
 * Creates a one-way sequenced motion component that plays ordered choreography steps serially
 * on a persistent wrapped child element (or across targeted descendants inside it).
 *
 * Accepts either a static array of `ChoreographyMotion` steps (atoms, parallel arrays, `hold()`,
 * `layer()`, `stagger()`, or nested `sequence()`) or a dynamic function returning steps.
 */
export function createSequenceComponent<
  Params extends {
    [K in keyof Params]: K extends 'element' ? unknown : MotionParam;
  } = {},
>(
  steps: (
    | readonly ChoreographyMotion[]
    | ((params: { element: HTMLElement } & Params) => readonly ChoreographyMotion[])
  ) &
    ((Params extends unknown ? keyof Params : never) & keyof SequenceParams extends never ? unknown : never) &
    ([Params extends { element?: infer E } ? (HTMLElement extends E ? true : false) : true] extends [true]
      ? unknown
      : never),
  options?: CreateSequenceOptions,
): MotionComponent<
  SequenceParams & {
    [K in keyof Params as Exclude<K, keyof SequenceParams | 'element'>]: Extract<Params[K], MotionParam>;
  }
> {
  const defaultGap = options?.defaultGap;

  type ComponentParams = SequenceParams & {
    [K in keyof Params as Exclude<K, keyof SequenceParams | 'element'>]: Extract<Params[K], MotionParam>;
  };

  return createChoreographyComponent<ComponentParams>(
    ({ element, gap = defaultGap, ...rest }) => {
      const resolvedSteps = typeof steps === 'function' ? steps({ ...(rest as unknown as Params), element }) : steps;
      return sequence(resolvedSteps, gap !== undefined ? { gap } : undefined);
    },
    { resolveTarget: options?.resolveTarget },
  );
}
