import * as React from 'react';
import { render } from '@testing-library/react';
import { createPresenceComponentVariant } from '@fluentui/react-motion';

import { Slide } from '../../src/components/Slide';
import type { SlideParams } from '../../src/components/Slide';
import type { OptVal, SlideParamsModel } from './slideEndpointKernels';
import { absentVal, evalSlideInKernel, evalSlideOutKernel, resolveSlideEndpointsKernel } from './slideEndpointKernels';

const VALUE_TO_PX: Record<number, string> = {
  0: '0px',
  10: '10px',
  [-10]: '-10px',
  16: '16px',
  20: '20px',
  [-20]: '-20px',
  24: '24px',
  30: '30px',
  [-30]: '-30px',
  40: '40px',
};

function val(v: number): OptVal {
  return { present: true, value: v };
}

function makeModel(partial: Partial<SlideParamsModel>): SlideParamsModel {
  const a = absentVal();
  return {
    fromX: a,
    fromY: a,
    inX: a,
    inY: a,
    toX: a,
    toY: a,
    duration: a,
    exitDuration: a,
    easing: a,
    exitEasing: a,
    delay: a,
    exitDelay: a,
    ...partial,
  };
}

function modelToSlideProps(model: SlideParamsModel): SlideParams {
  const props: SlideParams = { animateOpacity: false };
  if (model.fromX.present) {
    props.fromX = VALUE_TO_PX[model.fromX.value];
  }
  if (model.fromY.present) {
    props.fromY = VALUE_TO_PX[model.fromY.value];
  }
  if (model.inX.present) {
    props.inX = VALUE_TO_PX[model.inX.value];
  }
  if (model.inY.present) {
    props.inY = VALUE_TO_PX[model.inY.value];
  }
  if (model.toX.present) {
    props.toX = VALUE_TO_PX[model.toX.value];
  }
  if (model.toY.present) {
    props.toY = VALUE_TO_PX[model.toY.value];
  }
  if (model.duration.present) {
    props.duration = model.duration.value;
  }
  if (model.exitDuration.present) {
    props.exitDuration = model.exitDuration.value;
  }
  if (model.delay.present) {
    props.delay = model.delay.value;
  }
  if (model.exitDelay.present) {
    props.exitDelay = model.exitDelay.value;
  }
  return props;
}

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
  const ElementMock = React.forwardRef<{ animate: jest.Mock }>((_, ref) => {
    React.useImperativeHandle(ref, () => ({ animate: animateMock }));
    return <div />;
  });
  return { ElementMock, animateMock };
}

function parseTranslatePair(translate: string): [string, string] {
  const parts = translate.trim().split(/\s+/);
  if (parts.length !== 2) {
    throw new Error(`Unexpected translate keyframe: ${translate}`);
  }
  return [parts[0], parts[1]];
}

describe('slideEndpointKernels differential correspondence', () => {
  it('matches Slide root enter and exit endpoints across the full toX/toY truth table', () => {
    const cases: SlideParamsModel[] = [
      // Neither toX nor toY authored -> exit mirrors (fromX, fromY)
      makeModel({ fromX: val(10), fromY: val(-20), inX: val(16), inY: val(24) }),
      // Only toX authored -> omitted toY resets to 0px rather than leaking fromY
      makeModel({ fromX: val(10), fromY: val(-20), toX: val(30) }),
      // Only toY authored -> omitted toX resets to 0px rather than leaking fromX
      makeModel({ fromX: val(10), fromY: val(-20), toY: val(40) }),
      // Explicit '0px' on toX counts as authored -> omitted toY resets to 0px
      makeModel({ fromX: val(10), fromY: val(-20), toX: val(0) }),
      // Explicit '0px' on toY counts as authored -> omitted toX resets to 0px
      makeModel({ fromX: val(10), fromY: val(-20), toY: val(0) }),
      // Both toX and toY authored -> exact authored destination
      makeModel({ fromX: val(10), fromY: val(-20), inX: val(16), inY: val(24), toX: val(-30), toY: val(40) }),
    ];

    for (const model of cases) {
      const expected = resolveSlideEndpointsKernel(model);
      const props = modelToSlideProps(model);
      const { ElementMock, animateMock } = createElementMock();

      const { rerender } = render(
        <Slide visible={false} {...props}>
          <ElementMock />
        </Slide>,
      );

      animateMock.mockClear();
      rerender(
        <Slide visible={true} {...props}>
          <ElementMock />
        </Slide>,
      );

      const enterKeyframes = animateMock.mock.calls[0][0] as Array<{ translate: string }>;
      expect(parseTranslatePair(enterKeyframes[0].translate)).toEqual([
        VALUE_TO_PX[expected.fromX],
        VALUE_TO_PX[expected.fromY],
      ]);
      expect(parseTranslatePair(enterKeyframes[1].translate)).toEqual([
        VALUE_TO_PX[expected.inX],
        VALUE_TO_PX[expected.inY],
      ]);

      animateMock.mockClear();
      rerender(
        <Slide visible={false} {...props}>
          <ElementMock />
        </Slide>,
      );

      const exitKeyframes = animateMock.mock.calls[0][0] as Array<{ translate: string }>;
      expect(parseTranslatePair(exitKeyframes[0].translate)).toEqual([
        VALUE_TO_PX[expected.inX],
        VALUE_TO_PX[expected.inY],
      ]);
      expect(parseTranslatePair(exitKeyframes[1].translate)).toEqual([
        VALUE_TO_PX[expected.toX],
        VALUE_TO_PX[expected.toY],
      ]);
    }
  });

  it('matches evalSlideInKernel and evalSlideOutKernel on a custom inX/inY variant including widened caller objects', () => {
    const variantDefaults = makeModel({
      fromX: val(-10),
      fromY: val(20),
      inX: val(16),
      inY: val(24),
      duration: val(180),
      exitDuration: val(140),
    });
    const OffsetSlide = createPresenceComponentVariant(Slide, modelToSlideProps(variantDefaults));

    // Widened caller object includes forbidden inX/inY/toX/exitDuration on .In
    const inCaller = makeModel({
      fromX: val(-30),
      inX: val(40),
      inY: val(40),
      toX: val(30),
      duration: val(220),
      exitDuration: val(999),
    });
    const expectedIn = evalSlideInKernel(variantDefaults, inCaller);
    {
      const { ElementMock, animateMock } = createElementMock();
      const DynamicIn = OffsetSlide.In as unknown as React.ComponentType<Record<string, unknown>>;
      render(
        <DynamicIn {...modelToSlideProps(inCaller)}>
          <ElementMock />
        </DynamicIn>,
      );
      const enterKeyframes = animateMock.mock.calls[0][0] as Array<{ translate: string }>;
      const enterOptions = animateMock.mock.calls[0][1] as KeyframeAnimationOptions;
      expect(parseTranslatePair(enterKeyframes[0].translate)).toEqual([
        VALUE_TO_PX[expectedIn.fromX],
        VALUE_TO_PX[expectedIn.fromY],
      ]);
      expect(parseTranslatePair(enterKeyframes[1].translate)).toEqual([
        VALUE_TO_PX[expectedIn.inX],
        VALUE_TO_PX[expectedIn.inY],
      ]);
      expect(enterOptions.duration).toBe(220);
    }

    // Widened caller object includes forbidden fromX/inX/exitDuration on .Out plus single-axis duration + partial toX
    const outCaller = makeModel({
      fromX: val(40),
      inX: val(40),
      toX: val(30),
      duration: val(310),
      exitDuration: val(999),
    });
    const expectedOut = evalSlideOutKernel(variantDefaults, outCaller);
    {
      const { ElementMock, animateMock } = createElementMock();
      const DynamicOut = OffsetSlide.Out as unknown as React.ComponentType<Record<string, unknown>>;
      render(
        <DynamicOut {...modelToSlideProps(outCaller)}>
          <ElementMock />
        </DynamicOut>,
      );
      const exitKeyframes = animateMock.mock.calls[0][0] as Array<{ translate: string }>;
      const exitOptions = animateMock.mock.calls[0][1] as KeyframeAnimationOptions;
      expect(parseTranslatePair(exitKeyframes[0].translate)).toEqual([
        VALUE_TO_PX[expectedOut.inX],
        VALUE_TO_PX[expectedOut.inY],
      ]);
      expect(parseTranslatePair(exitKeyframes[1].translate)).toEqual([
        VALUE_TO_PX[expectedOut.toX],
        VALUE_TO_PX[expectedOut.toY],
      ]);
      expect(exitOptions.duration).toBe(310);
    }
  });
});
