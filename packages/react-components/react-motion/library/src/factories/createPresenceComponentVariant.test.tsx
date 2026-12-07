import * as React from 'react';
import { render } from '@testing-library/react';

import type { PresenceMotionFn } from '../types';
import { createPresenceComponent } from './createPresenceComponent';
import { createPresenceComponentVariant } from './createPresenceComponentVariant';

jest.mock('./createPresenceComponent', () => {
  const module = jest.requireActual('./createPresenceComponent');

  return {
    ...module,
    createPresenceComponent: jest.fn().mockImplementation(module.createPresenceComponent),
  };
});

const PRESENCE_MOTION: PresenceMotionFn<{ outOpacity?: number; duration?: number; easing?: string }> = ({
  outOpacity = 0,
  duration = 1000,
  easing = 'linear',
}) => ({
  enter: [{ keyframes: [{ opacity: outOpacity }, { opacity: 1 }], duration, easing }],
  exit: [{ keyframes: [{ opacity: 1 }, { opacity: outOpacity }], duration, easing }],
});
const PRESENCE_COMPONENT = createPresenceComponent(PRESENCE_MOTION);

const MOTION_PARAMS = {
  element: document.createElement('div'),
};

describe('createPresenceComponentVariant', () => {
  it('overrides motion parameters used within motion atom arrays', () => {
    // variant params overriding the default motion params
    const outOpacity = 0.3;
    const duration = 500;
    const easing = 'ease-in-out';

    const PresenceVariant = createPresenceComponentVariant(PRESENCE_COMPONENT, {
      outOpacity,
      duration,
      easing,
    });
    const overrideFn = (createPresenceComponent as jest.Mock).mock.calls[0][0];

    const { getByText } = render(
      <PresenceVariant visible>
        <div>Hello world!</div>
      </PresenceVariant>,
    );

    expect(PresenceVariant).not.toBe(PRESENCE_COMPONENT);
    expect(getByText('Hello world!')).toBeInTheDocument();

    expect(createPresenceComponent).toHaveBeenCalledTimes(1);
    expect(createPresenceComponent).toHaveBeenCalledWith(expect.any(Function));

    expect(overrideFn).toBeInstanceOf(Function);
    expect(overrideFn(MOTION_PARAMS)).toEqual({
      enter: [
        {
          duration,
          easing,
          keyframes: [{ opacity: outOpacity }, { opacity: 1 }],
        },
      ],
      exit: [
        {
          duration,
          easing,
          keyframes: [{ opacity: 1 }, { opacity: outOpacity }],
        },
      ],
    });

    // Forwarding explicit undefined preserves variant defaults while defined falsy 0 still overrides.
    expect(overrideFn({ ...MOTION_PARAMS, duration: undefined, easing: undefined, outOpacity: 0 })).toEqual({
      enter: [
        {
          duration,
          easing,
          keyframes: [{ opacity: 0 }, { opacity: 1 }],
        },
      ],
      exit: [
        {
          duration,
          easing,
          keyframes: [{ opacity: 1 }, { opacity: 0 }],
        },
      ],
    });
  });

  it('propagates directional adapters and flattens nested variant defaults', () => {
    const mergeParams = jest.fn(
      (
        defaults: Partial<{ fromScale?: number; toScale?: number; duration?: number; exitDuration?: number }>,
        overrides: Partial<{ fromScale?: number; toScale?: number; duration?: number; exitDuration?: number }>,
      ) => ({ ...defaults, ...overrides }),
    );
    const scaleFn = jest.fn(
      ({
        fromScale = 0.9,
        toScale = fromScale,
        duration = 200,
        exitDuration = duration,
      }: {
        element: HTMLElement;
        fromScale?: number;
        toScale?: number;
        duration?: number;
        exitDuration?: number;
      }) => ({
        enter: [{ keyframes: [{ scale: `${fromScale}` }, { scale: '1' }], duration }],
        exit: [{ keyframes: [{ scale: '1' }, { scale: `${toScale}` }], duration: exitDuration }],
      }),
    );

    const Scale = createPresenceComponent(scaleFn, {
      mapInParams: ({ fromScale, duration }: { fromScale?: number; duration?: number }) => ({ fromScale, duration }),
      mapOutParams: ({ toScale, duration }: { toScale?: number; duration?: number }) => ({
        toScale,
        exitDuration: duration,
      }),
      mergeParams,
    });

    const ScaleFast = createPresenceComponentVariant(Scale, { fromScale: 0.8, duration: 150 });
    const ScaleFastSubtle = createPresenceComponentVariant(ScaleFast, { toScale: 0.95, exitDuration: 100 });

    mergeParams.mockClear();
    scaleFn.mockClear();

    render(
      <ScaleFastSubtle.Out duration={75}>
        <div>Subtle</div>
      </ScaleFastSubtle.Out>,
    );

    // Pre-merged nested defaults invoke mergeParams once at render time, with .Out duration mapped to exitDuration.
    expect(mergeParams).toHaveBeenCalledTimes(1);
    expect(scaleFn).toHaveBeenCalledWith(
      expect.objectContaining({
        element: expect.any(HTMLElement),
        fromScale: 0.8,
        toScale: 0.95,
        duration: 150,
        exitDuration: 75,
      }),
    );
  });
});
