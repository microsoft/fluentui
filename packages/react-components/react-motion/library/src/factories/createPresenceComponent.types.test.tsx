import * as React from 'react';

import type { MotionParam, PresenceMotion, PresenceMotionFn } from '../types';
import type { MotionComponent } from './createMotionComponent';
import { createMotionComponentVariant } from './createMotionComponentVariant';
import type { PresenceComponent, PresenceComponentOptions } from './createPresenceComponent';
import { createPresenceComponent } from './createPresenceComponent';
import { createPresenceComponentVariant } from './createPresenceComponentVariant';

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
const expectTrue = <T extends true>(): T => true as T;

type TemporalFadeParams = {
  fromOpacity?: number;
  toOpacity?: number;
  duration?: number;
  exitDuration?: number;
  easing?: string;
  exitEasing?: string;
};

type TemporalFadeInParams = {
  fromOpacity?: number;
  duration?: number;
  easing?: string;
};

type TemporalFadeOutParams = {
  toOpacity?: number;
  duration?: number;
  easing?: string;
};

const staticMotion: PresenceMotion = {
  enter: { keyframes: [{ opacity: 0 }, { opacity: 1 }], duration: 200 },
  exit: { keyframes: [{ opacity: 1 }, { opacity: 0 }], duration: 200 },
};

const fadeFn: PresenceMotionFn<TemporalFadeParams> = () => staticMotion;

const mapInParams = ({ fromOpacity, duration, easing }: TemporalFadeInParams): Partial<TemporalFadeParams> => ({
  fromOpacity,
  duration,
  easing,
});

const mapOutParams = ({ toOpacity, duration, easing }: TemporalFadeOutParams): Partial<TemporalFadeParams> => ({
  toOpacity,
  exitDuration: duration,
  exitEasing: easing,
});

// Checked by `yarn nx run react-motion:type-check` via `tsconfig.spec.json`; Jest strips types via @swc/jest.
describe('createPresenceComponent (type tests)', () => {
  it('infers exact types for single-argument legacy overloads', () => {
    const StaticComp = createPresenceComponent(staticMotion);
    const InferredFnComp = createPresenceComponent(fadeFn);
    const ExplicitSingleGenericComp = createPresenceComponent<TemporalFadeParams>(() => staticMotion);

    expect(expectTrue<Equal<typeof StaticComp, PresenceComponent<{}>>>()).toBe(true);
    expect(
      expectTrue<
        Equal<typeof InferredFnComp, PresenceComponent<TemporalFadeParams, TemporalFadeParams, TemporalFadeParams>>
      >(),
    ).toBe(true);
    expect(expectTrue<Equal<typeof ExplicitSingleGenericComp, PresenceComponent<TemporalFadeParams>>>()).toBe(true);
  });

  it('infers exact directional types for defined options and upcasts to PresenceComponent<MotionParams>', () => {
    const BothAdapters = createPresenceComponent(fadeFn, { mapInParams, mapOutParams });
    const InOnly = createPresenceComponent(fadeFn, { mapInParams });
    const OutOnly = createPresenceComponent(fadeFn, { mapOutParams });
    const EmptyOpts = createPresenceComponent(fadeFn, {});

    expect(
      expectTrue<
        Equal<typeof BothAdapters, PresenceComponent<TemporalFadeParams, TemporalFadeInParams, TemporalFadeOutParams>>
      >(),
    ).toBe(true);
    expect(
      expectTrue<
        Equal<typeof InOnly, PresenceComponent<TemporalFadeParams, TemporalFadeInParams, TemporalFadeParams>>
      >(),
    ).toBe(true);
    expect(
      expectTrue<
        Equal<typeof OutOnly, PresenceComponent<TemporalFadeParams, TemporalFadeParams, TemporalFadeOutParams>>
      >(),
    ).toBe(true);
    expect(expectTrue<Equal<typeof EmptyOpts, PresenceComponent<TemporalFadeParams>>>()).toBe(true);

    // Concrete directional PresenceComponent upcasts cleanly to 1-arg PresenceComponent<FullParams>.
    const upcastBase: PresenceComponent<TemporalFadeParams> = BothAdapters;
    expect(upcastBase).toBe(BothAdapters);

    // Directional JSX prop narrowing (positive and negative checks; not rendered).
    const _jsxChecks = () => (
      <>
        <BothAdapters visible fromOpacity={0} toOpacity={0} duration={200} exitDuration={150}>
          <div />
        </BothAdapters>
        <BothAdapters.In fromOpacity={0} duration={200} easing="ease-out">
          <div />
        </BothAdapters.In>
        <BothAdapters.Out toOpacity={0} duration={150} easing="ease-in">
          <div />
        </BothAdapters.Out>

        {/* @ts-expect-error .In does not accept toOpacity */}
        <BothAdapters.In toOpacity={0}>
          <div />
        </BothAdapters.In>
        {/* @ts-expect-error .In does not accept exitDuration */}
        <BothAdapters.In exitDuration={100}>
          <div />
        </BothAdapters.In>
        {/* @ts-expect-error .Out does not accept fromOpacity */}
        <BothAdapters.Out fromOpacity={0}>
          <div />
        </BothAdapters.Out>
        {/* @ts-expect-error .Out does not accept exitDuration */}
        <BothAdapters.Out exitDuration={100}>
          <div />
        </BothAdapters.Out>
      </>
    );
    expect(_jsxChecks).toBeDefined();
  });

  it('supports optional and undefined options forwarding while rejecting unsound directional claims', () => {
    const wrapConcrete = (
      fn: PresenceMotionFn<TemporalFadeParams>,
      opts?: PresenceComponentOptions<TemporalFadeParams>,
    ) => createPresenceComponent(fn, opts);

    const wrapGeneric = <P extends Record<string, MotionParam>>(
      fn: PresenceMotionFn<P>,
      opts?: PresenceComponentOptions<P>,
    ) => createPresenceComponent(fn, opts);

    const ConcreteWrapped = wrapConcrete(fadeFn);
    const GenericWrapped = wrapGeneric(fadeFn);
    const InferredUndefined = createPresenceComponent(fadeFn, undefined);
    const ExplicitUndefined = createPresenceComponent<TemporalFadeParams>(() => staticMotion, undefined);

    expect(expectTrue<Equal<typeof ConcreteWrapped, PresenceComponent<TemporalFadeParams>>>()).toBe(true);
    expect(expectTrue<Equal<typeof GenericWrapped, PresenceComponent<TemporalFadeParams>>>()).toBe(true);
    expect(expectTrue<Equal<typeof InferredUndefined, PresenceComponent<TemporalFadeParams>>>()).toBe(true);
    expect(expectTrue<Equal<typeof ExplicitUndefined, PresenceComponent<TemporalFadeParams>>>()).toBe(true);

    // Optional subset directional options safely fall back to overload 3 (un-narrowed PresenceComponent<FullParams>).
    const forwardOptionalSubset = (
      fn: PresenceMotionFn<TemporalFadeParams>,
      maybeSubsetOpts?: PresenceComponentOptions<TemporalFadeParams, TemporalFadeInParams>,
    ) => createPresenceComponent(fn, maybeSubsetOpts);
    const FallbackComp = forwardOptionalSubset(fadeFn);
    expect(expectTrue<Equal<typeof FallbackComp, PresenceComponent<TemporalFadeParams>>>()).toBe(true);

    // Negative soundness checks (not executed).
    type StrictParams = { duration: number };
    type RenamedInParams = { ms: number };
    const _invalidCalls = (
      fn: PresenceMotionFn<TemporalFadeParams>,
      strictFn: PresenceMotionFn<StrictParams>,
      maybeRenamedOpts?: PresenceComponentOptions<StrictParams, RenamedInParams>,
    ) => {
      // @ts-expect-error cannot supply custom directional type args without options
      createPresenceComponent<TemporalFadeParams, TemporalFadeInParams, TemporalFadeOutParams>(fn);
      // @ts-expect-error cannot supply custom directional type args with undefined options
      createPresenceComponent<TemporalFadeParams, TemporalFadeInParams, TemporalFadeOutParams>(fn, undefined);
      // @ts-expect-error cannot forward optional incompatible directional options without narrowing
      createPresenceComponent(strictFn, maybeRenamedOpts);
      // @ts-expect-error static PresenceMotion object cannot be combined with options
      createPresenceComponent(staticMotion, {});
      // @ts-expect-error static PresenceMotion object cannot be combined with undefined options
      createPresenceComponent(staticMotion, undefined);
    };
    expect(_invalidCalls).toBeDefined();
  });

  it('requires defined directional adapters when directional params cannot pass through as MotionParams', () => {
    type StrictParams = { duration: number };
    type OptionalDurationParams = { duration?: number };
    type RenamedInParams = { ms: number };
    type RenamedOutParams = { outMs: number };

    const strictFn: PresenceMotionFn<StrictParams> = () => staticMotion;
    const optionalDurationFn: PresenceMotionFn<OptionalDurationParams> = () => staticMotion;

    // Positive: compatible explicit `undefined` adapters, subset passthrough, and inferred/explicit renamed adapters.
    const ExplicitUndefinedIn = createPresenceComponent(fadeFn, { mapInParams: undefined });
    const ExplicitUndefinedOut = createPresenceComponent(fadeFn, { mapOutParams: undefined });
    const SubsetPassthrough = createPresenceComponent<TemporalFadeParams, TemporalFadeInParams>(fadeFn, {});
    const InferredRenamedIn = createPresenceComponent(strictFn, {
      mapInParams: ({ ms }: RenamedInParams) => ({ duration: ms }),
    });
    const ExplicitRenamedBoth = createPresenceComponent<StrictParams, RenamedInParams, RenamedOutParams>(strictFn, {
      mapInParams: ({ ms }) => ({ duration: ms }),
      mapOutParams: ({ outMs }) => ({ duration: outMs }),
    });
    const RenamedVariant = createPresenceComponentVariant(ExplicitRenamedBoth, { duration: 150 });

    expect(expectTrue<Equal<typeof ExplicitUndefinedIn, PresenceComponent<TemporalFadeParams>>>()).toBe(true);
    expect(expectTrue<Equal<typeof ExplicitUndefinedOut, PresenceComponent<TemporalFadeParams>>>()).toBe(true);
    expect(
      expectTrue<
        Equal<typeof SubsetPassthrough, PresenceComponent<TemporalFadeParams, TemporalFadeInParams, TemporalFadeParams>>
      >(),
    ).toBe(true);
    expect(
      expectTrue<Equal<typeof InferredRenamedIn, PresenceComponent<StrictParams, RenamedInParams, StrictParams>>>(),
    ).toBe(true);
    expect(
      expectTrue<
        Equal<typeof ExplicitRenamedBoth, PresenceComponent<StrictParams, RenamedInParams, RenamedOutParams>>
      >(),
    ).toBe(true);
    expect(
      expectTrue<Equal<typeof RenamedVariant, PresenceComponent<StrictParams, RenamedInParams, RenamedOutParams>>>(),
    ).toBe(true);

    // Negative: incompatible directional types cannot omit their adapter or pass `undefined`.
    const _invalidAdapterCalls = () => {
      // @ts-expect-error incompatible InParams requires a defined mapInParams adapter
      createPresenceComponent<StrictParams, RenamedInParams>(strictFn, {});
      // @ts-expect-error incompatible InParams rejects explicit mapInParams: undefined
      createPresenceComponent<StrictParams, RenamedInParams>(strictFn, { mapInParams: undefined });
      // @ts-expect-error incompatible OutParams requires a defined mapOutParams adapter
      createPresenceComponent<StrictParams, StrictParams, RenamedOutParams>(strictFn, {});
      // @ts-expect-error incompatible OutParams rejects explicit mapOutParams: undefined
      createPresenceComponent<StrictParams, StrictParams, RenamedOutParams>(strictFn, { mapOutParams: undefined });
      // @ts-expect-error providing mapInParams does not satisfy an omitted incompatible OutParams adapter
      createPresenceComponent<StrictParams, RenamedInParams, RenamedOutParams>(strictFn, {
        mapInParams: ({ ms }) => ({ duration: ms }),
      });
      createPresenceComponent<StrictParams, RenamedInParams, RenamedOutParams>(strictFn, {
        mapInParams: ({ ms }) => ({ duration: ms }),
        // @ts-expect-error providing mapInParams does not satisfy an explicitly undefined incompatible OutParams adapter
        mapOutParams: undefined,
      });
      // @ts-expect-error disjoint renamed InParams is not assignable even to an all-optional MotionParams
      createPresenceComponent<OptionalDurationParams, RenamedInParams>(optionalDurationFn, {});
      // @ts-expect-error mixed safe/unsafe union InParams still requires mapInParams (non-distributive check)
      createPresenceComponent<StrictParams, StrictParams | RenamedInParams>(strictFn, {});

      // @ts-expect-error direct PresenceComponentOptions annotation rejects omitted incompatible mapInParams
      const _missingDirectIn: PresenceComponentOptions<StrictParams, RenamedInParams> = {};
      const _undefinedDirectIn: PresenceComponentOptions<StrictParams, RenamedInParams> = {
        // @ts-expect-error direct PresenceComponentOptions annotation rejects explicit mapInParams: undefined
        mapInParams: undefined,
      };
      // @ts-expect-error direct PresenceComponentOptions annotation rejects omitted incompatible mapOutParams
      const _missingDirectOut: PresenceComponentOptions<StrictParams, StrictParams, RenamedOutParams> = {};
      return [_missingDirectIn, _undefinedDirectIn, _missingDirectOut];
    };
    expect(_invalidAdapterCalls).toBeDefined();
  });

  it('requires directional adapters to return full MotionParams when fields are required or discriminated', () => {
    type StrictSlideParams = {
      axis: 'x' | 'y';
      from?: string;
      to?: string;
    };
    type DiscriminatedParams = { mode: 'slide'; fromX: string } | { mode: 'fade'; fromOpacity: number };

    const strictSlideFn: PresenceMotionFn<StrictSlideParams> = () => staticMotion;
    const discriminatedFn: PresenceMotionFn<DiscriminatedParams> = () => staticMotion;

    // Positive: adapters that return required fields and complete union members compile.
    const ValidStrictSlide = createPresenceComponent(strictSlideFn, {
      mapInParams: ({ axis, from }: { axis: 'x' | 'y'; from?: string }) => ({ axis, from }),
      mapOutParams: ({ axis, to }: { axis: 'x' | 'y'; to?: string }) => ({ axis, to }),
    });
    const ValidDiscriminated = createPresenceComponent(discriminatedFn, {
      mapInParams: (params: DiscriminatedParams) => params,
      mapOutParams: ({ fromOpacity }: { fromOpacity: number }) => ({ mode: 'fade' as const, fromOpacity }),
    });
    expect(ValidStrictSlide).toBeDefined();
    expect(ValidDiscriminated).toBeDefined();

    // Negative: adapters cannot omit required fields or return partial discriminated union members.
    const _invalidAdapterReturns = () => {
      createPresenceComponent(strictSlideFn, {
        // @ts-expect-error mapInParams must return required `axis` field
        mapInParams: ({ from }: { from?: string }) => ({ from }),
      });
      createPresenceComponent(strictSlideFn, {
        // @ts-expect-error mapOutParams must return required `axis` field
        mapOutParams: ({ to }: { to?: string }) => ({ to }),
      });
      createPresenceComponent(strictSlideFn, {
        // @ts-expect-error mapInParams cannot return empty object when MotionParams has required fields
        mapInParams: () => ({}),
      });
      createPresenceComponent(discriminatedFn, {
        // @ts-expect-error mapInParams cannot omit required `fromX` on the 'slide' branch
        mapInParams: () => ({ mode: 'slide' as const }),
      });
      createPresenceComponent(discriminatedFn, {
        // @ts-expect-error mapOutParams cannot omit required `fromOpacity` on the 'fade' branch
        mapOutParams: () => ({ mode: 'fade' as const }),
      });
    };
    expect(_invalidAdapterReturns).toBeDefined();
  });

  it('preserves exact directional types across createPresenceComponentVariant and createMotionComponentVariant', () => {
    const Fade = createPresenceComponent(fadeFn, { mapInParams, mapOutParams });
    const FadeV1 = createPresenceComponentVariant(Fade, { duration: 150 });
    const FadeV2 = createPresenceComponentVariant(FadeV1, { exitDuration: 100 });

    expect(
      expectTrue<
        Equal<typeof FadeV1, PresenceComponent<TemporalFadeParams, TemporalFadeInParams, TemporalFadeOutParams>>
      >(),
    ).toBe(true);
    expect(
      expectTrue<
        Equal<typeof FadeV2, PresenceComponent<TemporalFadeParams, TemporalFadeInParams, TemporalFadeOutParams>>
      >(),
    ).toBe(true);

    const upcastVariant: PresenceComponent<TemporalFadeParams> = FadeV2;
    expect(upcastVariant).toBe(FadeV2);

    const Legacy = createPresenceComponent<TemporalFadeParams>(() => staticMotion);
    const LegacyVariant = createPresenceComponentVariant<TemporalFadeParams>(Legacy, { duration: 150 });
    expect(expectTrue<Equal<typeof LegacyVariant, PresenceComponent<TemporalFadeParams>>>()).toBe(true);

    const FadeInVariant = createMotionComponentVariant(FadeV2.In, { duration: 180 });
    const FadeOutVariant = createMotionComponentVariant(FadeV2.Out, { duration: 120 });

    expect(expectTrue<Equal<typeof FadeInVariant, MotionComponent<TemporalFadeInParams>>>()).toBe(true);
    expect(expectTrue<Equal<typeof FadeOutVariant, MotionComponent<TemporalFadeOutParams>>>()).toBe(true);

    const _variantChecks = () => {
      // @ts-expect-error Fade.In variant defaults do not accept toOpacity
      createMotionComponentVariant(FadeV2.In, { toOpacity: 0 });
      // @ts-expect-error Fade.In variant defaults do not accept exitDuration
      createMotionComponentVariant(FadeV2.In, { exitDuration: 100 });
      // @ts-expect-error Fade.Out variant defaults do not accept fromOpacity
      createMotionComponentVariant(FadeV2.Out, { fromOpacity: 0 });
      // @ts-expect-error Fade.Out variant defaults do not accept exitDuration
      createMotionComponentVariant(FadeV2.Out, { exitDuration: 100 });

      return (
        <>
          {/* @ts-expect-error Variant preserves .In narrowing */}
          <FadeV2.In toOpacity={0}>
            <div />
          </FadeV2.In>
          {/* @ts-expect-error Variant preserves .Out narrowing */}
          <FadeV2.Out fromOpacity={0}>
            <div />
          </FadeV2.Out>
          {/* @ts-expect-error Motion variant of .In preserves narrowing */}
          <FadeInVariant exitDuration={100}>
            <div />
          </FadeInVariant>
          {/* @ts-expect-error Motion variant of .Out preserves narrowing */}
          <FadeOutVariant exitDuration={100}>
            <div />
          </FadeOutVariant>
        </>
      );
    };
    expect(_variantChecks).toBeDefined();
  });

  it('documents single-explicit-generic inference limitation versus inferred and explicit directional calls', () => {
    // Known TypeScript limitation (no partial type-argument inference): supplying only `<MotionParams>`
    // defaults `InParams` and `OutParams` to `MotionParams` instead of inferring them from the adapters,
    // so `.Out` keeps the broad `TemporalFadeParams` surface (not desired directional narrowing).
    const SingleExplicitFn = createPresenceComponent<TemporalFadeParams>(fadeFn, {
      mapInParams,
      mapOutParams,
    });
    const SingleExplicitInline = createPresenceComponent<TemporalFadeParams>(() => staticMotion, {
      mapInParams,
      mapOutParams,
    });

    expect(expectTrue<Equal<typeof SingleExplicitFn, PresenceComponent<TemporalFadeParams>>>()).toBe(true);
    expect(expectTrue<Equal<typeof SingleExplicitInline, PresenceComponent<TemporalFadeParams>>>()).toBe(true);

    // Contrasting supported forms: omit explicit type args with a typed motion function,
    // or supply all three explicit type arguments `<MotionParams, InParams, OutParams>`.
    const InferredDirectional = createPresenceComponent(fadeFn, {
      mapInParams,
      mapOutParams,
    });
    const ExplicitAllThree = createPresenceComponent<TemporalFadeParams, TemporalFadeInParams, TemporalFadeOutParams>(
      () => staticMotion,
      {
        mapInParams,
        mapOutParams,
      },
    );

    expect(
      expectTrue<
        Equal<
          typeof InferredDirectional,
          PresenceComponent<TemporalFadeParams, TemporalFadeInParams, TemporalFadeOutParams>
        >
      >(),
    ).toBe(true);
    expect(
      expectTrue<
        Equal<
          typeof ExplicitAllThree,
          PresenceComponent<TemporalFadeParams, TemporalFadeInParams, TemporalFadeOutParams>
        >
      >(),
    ).toBe(true);

    const _contrastJsx = () => (
      <>
        {/* Known limitation: single explicit generic leaves exitDuration accepted on .Out */}
        <SingleExplicitFn.Out exitDuration={100}>
          <div />
        </SingleExplicitFn.Out>
        <SingleExplicitInline.Out exitDuration={100}>
          <div />
        </SingleExplicitInline.Out>

        {/* Supported forms reject exitDuration on .Out and toOpacity on .In */}
        {/* @ts-expect-error inferred directional call rejects exitDuration on .Out */}
        <InferredDirectional.Out exitDuration={100}>
          <div />
        </InferredDirectional.Out>
        {/* @ts-expect-error inferred directional call rejects toOpacity on .In */}
        <InferredDirectional.In toOpacity={0}>
          <div />
        </InferredDirectional.In>
        {/* @ts-expect-error explicit 3-arg directional call rejects exitDuration on .Out */}
        <ExplicitAllThree.Out exitDuration={100}>
          <div />
        </ExplicitAllThree.Out>
        {/* @ts-expect-error explicit 3-arg directional call rejects toOpacity on .In */}
        <ExplicitAllThree.In toOpacity={0}>
          <div />
        </ExplicitAllThree.In>
      </>
    );
    expect(_contrastJsx).toBeDefined();
  });
});
