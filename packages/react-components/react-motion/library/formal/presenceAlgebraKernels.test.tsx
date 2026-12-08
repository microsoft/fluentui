import * as React from 'react';
import { render } from '@testing-library/react';

import type { PresenceMotion } from '../src/types';
import { createMotionComponentVariant } from '../src/factories/createMotionComponentVariant';
import { createPresenceComponent } from '../src/factories/createPresenceComponent';
import { createPresenceComponentVariant } from '../src/factories/createPresenceComponentVariant';
import type { ParamCell } from './presenceAlgebraKernels';
import {
  CANONICAL_SLOTS,
  SLOT_DELAY,
  SLOT_DURATION,
  SLOT_EASING,
  SLOT_EXIT_DURATION,
  SLOT_EXIT_EASING,
  SLOT_FROM,
  SLOT_IN,
  SLOT_SHARED,
  SLOT_TO,
  definedMerge,
  evalInMotionVariant,
  evalOutMotionVariant,
  evalTemporalIn,
  evalTemporalOut,
  spreadMerge,
  stripUndefinedKernel,
} from './presenceAlgebraKernels';

type CanonicalParams = {
  fromPose?: number;
  inPose?: number;
  toPose?: number;
  duration?: number;
  exitDuration?: number;
  easing?: number;
  exitEasing?: number;
  delay?: number;
  exitDelay?: number;
  shared?: number;
};

type CanonicalInParams = {
  fromPose?: number;
  duration?: number;
  easing?: number;
  delay?: number;
  shared?: number;
};

type CanonicalOutParams = {
  toPose?: number;
  duration?: number;
  easing?: number;
  delay?: number;
  shared?: number;
};

const CANONICAL_KEYS: readonly (keyof CanonicalParams)[] = [
  'fromPose',
  'inPose',
  'toPose',
  'duration',
  'exitDuration',
  'easing',
  'exitEasing',
  'delay',
  'exitDelay',
  'shared',
];

function cellsToObject(cells: readonly ParamCell[]): Partial<CanonicalParams> {
  const obj: Partial<CanonicalParams> = {};
  CANONICAL_KEYS.forEach((key, idx) => {
    const cell = cells[idx];
    if (cell.kind === 'undef') {
      obj[key] = undefined;
    } else if (cell.kind === 'val') {
      obj[key] = cell.id;
    }
  });
  return obj;
}

function objectToCells(obj: Record<string, unknown>): ParamCell[] {
  return CANONICAL_KEYS.map(key => {
    if (!Object.prototype.hasOwnProperty.call(obj, key)) {
      return { kind: 'absent' };
    }
    const value = obj[key];
    return value === undefined ? { kind: 'undef' } : { kind: 'val', id: value as number };
  });
}

function makeCells(overrides: Partial<Record<number, ParamCell>>): ParamCell[] {
  return Array.from({ length: CANONICAL_SLOTS }, (_, idx) => overrides[idx] ?? { kind: 'absent' });
}

const dummyMotion: PresenceMotion = {
  enter: { keyframes: [{ opacity: 0 }, { opacity: 1 }], duration: 100 },
  exit: { keyframes: [{ opacity: 1 }, { opacity: 0 }], duration: 100 },
};

function createElementMock() {
  const animateMock = jest.fn().mockImplementation(() => ({
    cancel: jest.fn(),
    persist: jest.fn(),
    finish: jest.fn(),
    set onfinish(fn: () => void) {
      fn();
    },
    set oncancel(fn: () => void) {
      fn();
    },
  }));
  const ElementMock = React.forwardRef<{ animate: () => void }>((_, ref) => {
    React.useImperativeHandle(ref, () => ({ animate: animateMock }));
    return <div />;
  });
  return { ElementMock };
}

describe('presenceAlgebraKernels differential correspondence', () => {
  it('matches evalTemporalIn and evalTemporalOut across nested createPresenceComponentVariant', () => {
    let observed: Record<string, unknown> = {};
    const Comp = createPresenceComponent(
      ({ element: _el, ...rest }: { element: HTMLElement } & CanonicalParams) => {
        observed = rest;
        return dummyMotion;
      },
      {
        mapInParams: ({ fromPose, duration, easing, delay, shared }: CanonicalInParams) => ({
          fromPose,
          duration,
          easing,
          delay,
          shared,
        }),
        mapOutParams: ({ toPose, duration, easing, delay, shared }: CanonicalOutParams) => ({
          toPose,
          exitDuration: duration,
          exitEasing: easing,
          exitDelay: delay,
          shared,
        }),
      },
    );

    const v1 = makeCells({
      [SLOT_FROM]: { kind: 'val', id: 10 },
      [SLOT_IN]: { kind: 'val', id: 20 },
      [SLOT_TO]: { kind: 'val', id: 30 },
      [SLOT_DURATION]: { kind: 'val', id: 150 },
      [SLOT_EXIT_DURATION]: { kind: 'val', id: 120 },
      [SLOT_SHARED]: { kind: 'val', id: 1 },
    });
    const v2 = makeCells({
      // Explicit undefined in a nested variant must preserve v1's duration (150).
      [SLOT_DURATION]: { kind: 'undef' },
      [SLOT_EASING]: { kind: 'val', id: 7 },
      [SLOT_EXIT_EASING]: { kind: 'val', id: 8 },
    });

    const V1 = createPresenceComponentVariant(Comp, cellsToObject(v1));
    const V2 = createPresenceComponentVariant(V1, cellsToObject(v2));
    const flatDefaults = definedMerge(definedMerge(makeCells({}), v1), v2);
    expect(flatDefaults[SLOT_DURATION]).toEqual({ kind: 'val', id: 150 });

    const inCases: ParamCell[][] = [
      makeCells({}),
      makeCells({ [SLOT_FROM]: { kind: 'val', id: 0 }, [SLOT_DURATION]: { kind: 'undef' } }),
      makeCells({
        [SLOT_FROM]: { kind: 'val', id: 99 },
        [SLOT_TO]: { kind: 'val', id: 777 },
        [SLOT_EXIT_DURATION]: { kind: 'val', id: 888 },
        [SLOT_DELAY]: { kind: 'val', id: 0 },
      }),
    ];

    for (const inCase of inCases) {
      const { ElementMock } = createElementMock();
      const DynamicIn = V2.In as unknown as React.ComponentType<Record<string, unknown>>;
      render(
        <DynamicIn {...cellsToObject(inCase)}>
          <ElementMock />
        </DynamicIn>,
      );
      expect(objectToCells(observed)).toEqual(evalTemporalIn(flatDefaults, inCase));
    }

    const outCases: ParamCell[][] = [
      makeCells({}),
      makeCells({ [SLOT_TO]: { kind: 'val', id: 0 }, [SLOT_DURATION]: { kind: 'val', id: 0 } }),
      makeCells({
        [SLOT_FROM]: { kind: 'val', id: 999 },
        [SLOT_IN]: { kind: 'val', id: 888 },
        [SLOT_EXIT_DURATION]: { kind: 'val', id: 777 },
        [SLOT_DURATION]: { kind: 'val', id: 400 },
        [SLOT_EASING]: { kind: 'val', id: 5 },
        [SLOT_DELAY]: { kind: 'val', id: 15 },
      }),
    ];

    for (const outCase of outCases) {
      const { ElementMock } = createElementMock();
      const DynamicOut = V2.Out as unknown as React.ComponentType<Record<string, unknown>>;
      render(
        <DynamicOut {...cellsToObject(outCase)}>
          <ElementMock />
        </DynamicOut>,
      );
      expect(objectToCells(observed)).toEqual(evalTemporalOut(flatDefaults, outCase));
    }
  });

  it('matches evalOutMotionVariant under createMotionComponentVariant(Variant.Out, ...)', () => {
    let observed: Record<string, unknown> = {};
    const Comp = createPresenceComponent(
      ({ element: _el, ...rest }: { element: HTMLElement } & CanonicalParams) => {
        observed = rest;
        return dummyMotion;
      },
      {
        mapOutParams: ({ toPose, duration, easing, delay, shared }: CanonicalOutParams) => ({
          toPose,
          exitDuration: duration,
          exitEasing: easing,
          exitDelay: delay,
          shared,
        }),
      },
    );

    const presenceDefaults = makeCells({
      [SLOT_DURATION]: { kind: 'val', id: 250 },
      [SLOT_EXIT_DURATION]: { kind: 'val', id: 180 },
      [SLOT_TO]: { kind: 'val', id: 5 },
    });
    const motionVariantOut = makeCells({
      [SLOT_DURATION]: { kind: 'val', id: 500 },
      [SLOT_DELAY]: { kind: 'val', id: 40 },
      [SLOT_TO]: { kind: 'undef' },
    });

    const V = createPresenceComponentVariant(Comp, cellsToObject(presenceDefaults));
    const MOut = createMotionComponentVariant(V.Out, cellsToObject(motionVariantOut) as CanonicalOutParams);

    const runtimeCases: ParamCell[][] = [
      makeCells({}),
      makeCells({ [SLOT_DURATION]: { kind: 'undef' }, [SLOT_DELAY]: { kind: 'undef' } }),
      makeCells({ [SLOT_DURATION]: { kind: 'val', id: 300 } }),
      makeCells({ [SLOT_DURATION]: { kind: 'val', id: 0 }, [SLOT_TO]: { kind: 'val', id: 9 } }),
    ];

    for (const runtimeCase of runtimeCases) {
      const { ElementMock } = createElementMock();
      render(
        <MOut {...(cellsToObject(runtimeCase) as CanonicalOutParams)}>
          <ElementMock />
        </MOut>,
      );
      expect(objectToCells(observed)).toEqual(evalOutMotionVariant(presenceDefaults, motionVariantOut, runtimeCase));
    }
  });

  it('matches evalInMotionVariant and equates motion variants with mapped presence variants on .In and .Out', () => {
    const baseSpy = jest.fn(({ element: _el, ...rest }: { element: HTMLElement } & CanonicalParams) => {
      void rest;
      return dummyMotion;
    });
    const mapInParams = ({ fromPose, duration, easing, delay, shared }: CanonicalInParams) => ({
      fromPose,
      duration,
      easing,
      delay,
      shared,
    });
    const mapOutParams = ({ toPose, duration, easing, delay, shared }: CanonicalOutParams) => ({
      toPose,
      exitDuration: duration,
      exitEasing: easing,
      exitDelay: delay,
      shared,
    });

    const Comp = createPresenceComponent(baseSpy, { mapInParams, mapOutParams });

    const presenceDefaults = makeCells({
      [SLOT_FROM]: { kind: 'val', id: 10 },
      [SLOT_TO]: { kind: 'val', id: 30 },
      [SLOT_DURATION]: { kind: 'val', id: 250 },
      [SLOT_EXIT_DURATION]: { kind: 'val', id: 180 },
      [SLOT_SHARED]: { kind: 'val', id: 1 },
    });
    const V = createPresenceComponentVariant(Comp, cellsToObject(presenceDefaults));

    // .In: createMotionComponentVariant(V.In, v) agrees with createPresenceComponentVariant(V, mapIn(v)).In.
    const motionVariantIn = makeCells({
      [SLOT_FROM]: { kind: 'val', id: 42 },
      [SLOT_DURATION]: { kind: 'val', id: 320 },
      [SLOT_DELAY]: { kind: 'undef' },
    });
    const MIn = createMotionComponentVariant(V.In, cellsToObject(motionVariantIn) as CanonicalInParams);
    const PIn = createPresenceComponentVariant(V, mapInParams(cellsToObject(motionVariantIn) as CanonicalInParams));

    const inRuntimeCases: ParamCell[][] = [
      makeCells({}),
      makeCells({ [SLOT_DURATION]: { kind: 'undef' }, [SLOT_FROM]: { kind: 'undef' } }),
      makeCells({ [SLOT_DURATION]: { kind: 'val', id: 0 }, [SLOT_DELAY]: { kind: 'val', id: 15 } }),
    ];

    for (const runtimeCase of inRuntimeCases) {
      baseSpy.mockClear();
      const { ElementMock: MotionEl } = createElementMock();
      render(
        <MIn {...(cellsToObject(runtimeCase) as CanonicalInParams)}>
          <MotionEl />
        </MIn>,
      );
      expect(baseSpy).toHaveBeenCalledTimes(1);
      const { element: _motionEl, ...motionRest } = baseSpy.mock.calls[0][0];
      const motionCells = objectToCells(motionRest);

      baseSpy.mockClear();
      const { ElementMock: PresenceEl } = createElementMock();
      render(
        <PIn.In {...(cellsToObject(runtimeCase) as CanonicalInParams)}>
          <PresenceEl />
        </PIn.In>,
      );
      expect(baseSpy).toHaveBeenCalledTimes(1);
      const { element: _presenceEl, ...presenceRest } = baseSpy.mock.calls[0][0];
      const presenceCells = objectToCells(presenceRest);

      const expected = evalInMotionVariant(presenceDefaults, motionVariantIn, runtimeCase);
      expect(motionCells).toEqual(expected);
      expect(presenceCells).toEqual(expected);
    }

    // .Out: createMotionComponentVariant(V.Out, v) agrees with createPresenceComponentVariant(V, mapOut(v)).Out.
    const motionVariantOut = makeCells({
      [SLOT_TO]: { kind: 'val', id: 55 },
      [SLOT_DURATION]: { kind: 'val', id: 400 },
      [SLOT_EASING]: { kind: 'undef' },
    });
    const MOut = createMotionComponentVariant(V.Out, cellsToObject(motionVariantOut) as CanonicalOutParams);
    const POut = createPresenceComponentVariant(V, mapOutParams(cellsToObject(motionVariantOut) as CanonicalOutParams));

    const outRuntimeCases: ParamCell[][] = [
      makeCells({}),
      makeCells({ [SLOT_DURATION]: { kind: 'undef' }, [SLOT_TO]: { kind: 'undef' } }),
      makeCells({ [SLOT_DURATION]: { kind: 'val', id: 90 }, [SLOT_TO]: { kind: 'val', id: 0 } }),
    ];

    for (const runtimeCase of outRuntimeCases) {
      baseSpy.mockClear();
      const { ElementMock: MotionEl } = createElementMock();
      render(
        <MOut {...(cellsToObject(runtimeCase) as CanonicalOutParams)}>
          <MotionEl />
        </MOut>,
      );
      expect(baseSpy).toHaveBeenCalledTimes(1);
      const { element: _motionEl, ...motionRest } = baseSpy.mock.calls[0][0];
      const motionCells = objectToCells(motionRest);

      baseSpy.mockClear();
      const { ElementMock: PresenceEl } = createElementMock();
      render(
        <POut.Out {...(cellsToObject(runtimeCase) as CanonicalOutParams)}>
          <PresenceEl />
        </POut.Out>,
      );
      expect(baseSpy).toHaveBeenCalledTimes(1);
      const { element: _presenceEl, ...presenceRest } = baseSpy.mock.calls[0][0];
      const presenceCells = objectToCells(presenceRest);

      const expected = evalOutMotionVariant(presenceDefaults, motionVariantOut, runtimeCase);
      expect(motionCells).toEqual(expected);
      expect(presenceCells).toEqual(expected);
    }
  });

  it('matches spreadMerge(empty, stripUndefinedKernel(runtime)) on configured base and empty variant across Root and unadapted directions', () => {
    let observed: Record<string, unknown> = {};
    const recordFn = ({ element: _el, ...rest }: { element: HTMLElement } & CanonicalParams) => {
      observed = rest;
      return dummyMotion;
    };

    const empty = makeCells({});
    const runtime = makeCells({
      [SLOT_DURATION]: { kind: 'undef' },
      [SLOT_DELAY]: { kind: 'val', id: 0 },
      [SLOT_SHARED]: { kind: 'undef' },
    });
    const expectedNormalized = spreadMerge(empty, stripUndefinedKernel(runtime));

    // Only mapInParams configured: Root and unadapted .Out match the normalized kernel on both base and empty variant.
    const WithInOnly = createPresenceComponent(recordFn, {
      mapInParams: ({ fromPose, duration, easing, delay, shared }: CanonicalInParams) => ({
        fromPose,
        duration,
        easing,
        delay,
        shared,
      }),
    });
    const WithInOnlyEmptyVariant = createPresenceComponentVariant(WithInOnly, {});

    for (const Comp of [WithInOnly, WithInOnlyEmptyVariant]) {
      const { ElementMock: RootEl } = createElementMock();
      render(
        <Comp visible {...cellsToObject(runtime)}>
          <RootEl />
        </Comp>,
      );
      expect(objectToCells(observed)).toEqual(expectedNormalized);

      const { ElementMock: OutEl } = createElementMock();
      render(
        <Comp.Out {...cellsToObject(runtime)}>
          <OutEl />
        </Comp.Out>,
      );
      expect(objectToCells(observed)).toEqual(expectedNormalized);
    }

    // Only mapOutParams configured: unadapted .In also matches the normalized kernel on both base and empty variant.
    const WithOutOnly = createPresenceComponent(recordFn, {
      mapOutParams: ({ toPose, duration, easing, delay, shared }: CanonicalOutParams) => ({
        toPose,
        exitDuration: duration,
        exitEasing: easing,
        exitDelay: delay,
        shared,
      }),
    });
    const WithOutOnlyEmptyVariant = createPresenceComponentVariant(WithOutOnly, {});

    for (const Comp of [WithOutOnly, WithOutOnlyEmptyVariant]) {
      const { ElementMock: InEl } = createElementMock();
      render(
        <Comp.In {...cellsToObject(runtime)}>
          <InEl />
        </Comp.In>,
      );
      expect(objectToCells(observed)).toEqual(expectedNormalized);
    }

    // Legacy omitted and explicit undefined options preserve own undefined keys (passthrough).
    for (const Legacy of [createPresenceComponent(recordFn), createPresenceComponent(recordFn, undefined)]) {
      const { ElementMock: LegacyEl } = createElementMock();
      render(
        <Legacy visible {...cellsToObject(runtime)}>
          <LegacyEl />
        </Legacy>,
      );
      expect(objectToCells(observed)).toEqual(runtime);
    }
  });
});
