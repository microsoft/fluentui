import * as React from 'react';
import { render } from '@testing-library/react';

import { Collapse, CollapseDelayed } from '../../src/components/Collapse';
import type { CollapseParams } from '../../src/components/Collapse';
import type { CollapseTimingParamsModel, OptReal } from './collapseTimingKernels';
import {
  absentReal,
  collapseDelayedDefaultsKernel,
  evalCollapseInKernel,
  evalCollapseOutKernel,
  resolveCollapseTimingKernel,
} from './collapseTimingKernels';

function val(v: number): OptReal {
  return { present: true, value: v };
}

function makeModel(partial: Partial<CollapseTimingParamsModel>): CollapseTimingParamsModel {
  const a = absentReal();
  return {
    duration: a,
    exitDuration: a,
    sizeDuration: a,
    opacityDuration: a,
    exitSizeDuration: a,
    exitOpacityDuration: a,
    delay: a,
    exitDelay: a,
    staggerDelay: a,
    exitStaggerDelay: a,
    ...partial,
  };
}

function modelToCollapseProps(model: CollapseTimingParamsModel): CollapseParams {
  const props: CollapseParams = {};
  if (model.duration.present) {
    props.duration = model.duration.value;
  }
  if (model.exitDuration.present) {
    props.exitDuration = model.exitDuration.value;
  }
  if (model.sizeDuration.present) {
    props.sizeDuration = model.sizeDuration.value;
  }
  if (model.opacityDuration.present) {
    props.opacityDuration = model.opacityDuration.value;
  }
  if (model.exitSizeDuration.present) {
    props.exitSizeDuration = model.exitSizeDuration.value;
  }
  if (model.exitOpacityDuration.present) {
    props.exitOpacityDuration = model.exitOpacityDuration.value;
  }
  if (model.delay.present) {
    props.delay = model.delay.value;
  }
  if (model.exitDelay.present) {
    props.exitDelay = model.exitDelay.value;
  }
  if (model.staggerDelay.present) {
    props.staggerDelay = model.staggerDelay.value;
  }
  if (model.exitStaggerDelay.present) {
    props.exitStaggerDelay = model.exitStaggerDelay.value;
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
  const ElementMock = React.forwardRef<{ animate: jest.Mock; scrollHeight: number; scrollWidth: number }>((_, ref) => {
    React.useImperativeHandle(ref, () => ({
      animate: animateMock,
      scrollHeight: 120,
      scrollWidth: 240,
    }));
    return <div />;
  });
  return { ElementMock, animateMock };
}

describe('collapseTimingKernels differential correspondence', () => {
  it('matches Collapse root enter and exit atom durations and delays across timing cascades', () => {
    const cases: CollapseTimingParamsModel[] = [
      // All defaults
      makeModel({}),
      // Broad duration & delay symmetry
      makeModel({ duration: val(320), delay: val(40), staggerDelay: val(60) }),
      // exitDuration drives exitSizeDuration & exitOpacityDuration independently of enter sizeDuration
      makeModel({ duration: val(300), sizeDuration: val(180), exitDuration: val(120) }),
      // Explicit zero overrides
      makeModel({
        duration: val(0),
        sizeDuration: val(0),
        opacityDuration: val(0),
        delay: val(0),
        staggerDelay: val(0),
      }),
      // Granular enter and exit overrides
      makeModel({
        sizeDuration: val(150),
        opacityDuration: val(250),
        staggerDelay: val(50),
        exitSizeDuration: val(110),
        exitOpacityDuration: val(90),
        exitDelay: val(20),
        exitStaggerDelay: val(70),
      }),
    ];

    for (const model of cases) {
      const expected = resolveCollapseTimingKernel(model);
      const props = modelToCollapseProps(model);
      const { ElementMock, animateMock } = createElementMock();

      const { rerender } = render(
        <Collapse visible={false} {...props}>
          <ElementMock />
        </Collapse>,
      );

      animateMock.mockClear();
      rerender(
        <Collapse visible={true} {...props}>
          <ElementMock />
        </Collapse>,
      );

      // Enter emits 3 atoms: [size, whitespace, opacity]
      const enterSizeOpts = animateMock.mock.calls[0][1] as KeyframeAnimationOptions;
      const enterWhitespaceOpts = animateMock.mock.calls[1][1] as KeyframeAnimationOptions;
      const enterOpacityOpts = animateMock.mock.calls[2][1] as KeyframeAnimationOptions;
      expect(enterSizeOpts.duration).toBe(expected.sizeDuration);
      expect(enterSizeOpts.delay).toBe(expected.enterSizeDelay);
      expect(enterWhitespaceOpts.duration).toBe(expected.sizeDuration);
      expect(enterWhitespaceOpts.delay).toBe(expected.enterSizeDelay);
      expect(enterOpacityOpts.duration).toBe(expected.opacityDuration);
      expect(enterOpacityOpts.delay).toBe(expected.enterOpacityDelay);

      animateMock.mockClear();
      rerender(
        <Collapse visible={false} {...props}>
          <ElementMock />
        </Collapse>,
      );

      // Exit emits 3 atoms: [opacity, size, whitespace]
      const exitOpacityOpts = animateMock.mock.calls[0][1] as KeyframeAnimationOptions;
      const exitSizeOpts = animateMock.mock.calls[1][1] as KeyframeAnimationOptions;
      const exitWhitespaceOpts = animateMock.mock.calls[2][1] as KeyframeAnimationOptions;
      expect(exitOpacityOpts.duration).toBe(expected.exitOpacityDuration);
      expect(exitOpacityOpts.delay).toBe(expected.exitOpacityDelay);
      expect(exitSizeOpts.duration).toBe(expected.exitSizeDuration);
      expect(exitSizeOpts.delay).toBe(expected.exitSizeDelay);
      expect(exitWhitespaceOpts.duration).toBe(expected.exitSizeDuration);
      expect(exitWhitespaceOpts.delay).toBe(expected.exitSizeDelay);
    }
  });

  it('matches evalCollapseInKernel and evalCollapseOutKernel on CollapseDelayed including broad duration, granular, zero, and widened props', () => {
    const delayedDefaults = collapseDelayedDefaultsKernel();
    const cases: CollapseTimingParamsModel[] = [
      // Broad duration alone leaves CollapseDelayed granular defaults intact
      makeModel({ duration: val(750) }),
      // Granular overrides including 0 plus forbidden exit* fields (which must be stripped by .In and .Out)
      makeModel({
        sizeDuration: val(0),
        opacityDuration: val(125),
        staggerDelay: val(0),
        delay: val(35),
        exitDuration: val(999),
        exitSizeDuration: val(888),
        exitOpacityDuration: val(777),
        exitStaggerDelay: val(666),
      }),
    ];

    for (const caller of cases) {
      const expectedIn = evalCollapseInKernel(delayedDefaults, caller);
      {
        const { ElementMock, animateMock } = createElementMock();
        const DynamicIn = CollapseDelayed.In as unknown as React.ComponentType<Record<string, unknown>>;
        render(
          <DynamicIn {...modelToCollapseProps(caller)}>
            <ElementMock />
          </DynamicIn>,
        );
        const enterSizeOpts = animateMock.mock.calls[0][1] as KeyframeAnimationOptions;
        const enterOpacityOpts = animateMock.mock.calls[2][1] as KeyframeAnimationOptions;
        expect(enterSizeOpts.duration).toBe(expectedIn.sizeDuration);
        expect(enterSizeOpts.delay).toBe(expectedIn.enterSizeDelay);
        expect(enterOpacityOpts.duration).toBe(expectedIn.opacityDuration);
        expect(enterOpacityOpts.delay).toBe(expectedIn.enterOpacityDelay);
      }

      const expectedOut = evalCollapseOutKernel(delayedDefaults, caller);
      {
        const { ElementMock, animateMock } = createElementMock();
        const DynamicOut = CollapseDelayed.Out as unknown as React.ComponentType<Record<string, unknown>>;
        render(
          <DynamicOut {...modelToCollapseProps(caller)}>
            <ElementMock />
          </DynamicOut>,
        );
        const exitOpacityOpts = animateMock.mock.calls[0][1] as KeyframeAnimationOptions;
        const exitSizeOpts = animateMock.mock.calls[1][1] as KeyframeAnimationOptions;
        expect(exitOpacityOpts.duration).toBe(expectedOut.exitOpacityDuration);
        expect(exitOpacityOpts.delay).toBe(expectedOut.exitOpacityDelay);
        expect(exitSizeOpts.duration).toBe(expectedOut.exitSizeDuration);
        expect(exitSizeOpts.delay).toBe(expectedOut.exitSizeDelay);
      }
    }
  });
});
