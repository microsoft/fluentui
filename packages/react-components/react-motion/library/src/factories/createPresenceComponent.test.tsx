import { act, render } from '@testing-library/react';
import * as React from 'react';

import type { MotionParam, PresenceMotion, PresenceMotionFn } from '../types';
import { createPresenceComponent } from './createPresenceComponent';
import type { PresenceComponent, PresenceComponentOptions } from './createPresenceComponent';
import { createPresenceComponentVariant } from './createPresenceComponentVariant';
import { applyCoupledPoseNeutrals, applyOutTimingDefaults } from './presenceParams';
import { MOTION_DEFINITION } from './createMotionComponent';
import type { MotionComponent } from './createMotionComponent';
import { PresenceGroupChildContext } from '../contexts/PresenceGroupChildContext';
import { MotionBehaviourProvider } from '../contexts/MotionBehaviourContext';
import type { PresenceMotionSlotProps } from '../slots/presenceMotionSlot';

const enterKeyframes = [{ opacity: 0 }, { opacity: 1 }];
const exitKeyframes = [{ opacity: 1 }, { opacity: 0 }];
const options = { duration: 500 as const, fill: 'forwards' as const };

const motion: PresenceMotion = {
  enter: { keyframes: enterKeyframes, ...options },
  exit: { keyframes: exitKeyframes, ...options },
};

function createElementMock() {
  const finishMock = jest.fn();
  const animateMock = jest.fn().mockImplementation(() => ({
    cancel: jest.fn(),
    persist: jest.fn(),
    finish: finishMock,

    set onfinish(fn: () => void) {
      fn();
    },
    set oncancel(fn: () => void) {
      fn();
    },
  }));
  const ElementMock = React.forwardRef<{ animate: () => void }, { onRender?: () => void }>((props, ref) => {
    React.useImperativeHandle(ref, () => ({
      animate: animateMock,
    }));

    props.onRender?.();

    return <div>ElementMock</div>;
  });

  return {
    animateMock,
    ElementMock,
    finishMock,
  };
}

describe('createPresenceComponent', () => {
  let hasAnimation: boolean;
  beforeEach(() => {
    if (!global.Animation) {
      hasAnimation = false;
      global.Animation = {
        // @ts-expect-error mock
        prototype: {
          persist: jest.fn(),
        },
      };
    } else {
      hasAnimation = true;
    }
  });

  afterEach(() => {
    if (!hasAnimation) {
      // @ts-expect-error mock
      delete global.Animation;
    }
  });

  describe('directional pose parameters', () => {
    const posedMotion: PresenceMotionFn<{
      from?: number;
      present?: number;
      to?: number;
      duration?: number;
      easing?: string;
      delay?: number;
      exitDuration?: number;
      exitEasing?: string;
      exitDelay?: number;
    }> = ({
      from = 0,
      present = 1,
      to = from,
      duration = 500,
      easing = 'linear',
      delay = 0,
      exitDuration = duration,
      exitEasing = easing,
      exitDelay = delay,
    }) => ({
      enter: { ...options, keyframes: [{ opacity: from }, { opacity: present }], duration, easing, delay },
      exit: {
        ...options,
        keyframes: [{ opacity: present }, { opacity: to }],
        duration: exitDuration,
        easing: exitEasing,
        delay: exitDelay,
      },
    });
    const TestPresence = createPresenceComponent(posedMotion, {
      poseProps: [{ from: 'from', in: 'present', to: 'to' }],
    });

    it('preserves legacy .Out exit timing defaults when poseProps is omitted', () => {
      const Plain = createPresenceComponent(posedMotion);
      const Variant = createPresenceComponentVariant(Plain, {
        exitDuration: 150,
        exitEasing: 'ease-out',
        exitDelay: 7,
      });
      const { animateMock, ElementMock } = createElementMock();
      const { unmount } = render(
        <Variant.Out duration={123} easing="linear" delay={25}>
          <ElementMock />
        </Variant.Out>,
      );
      expect(animateMock).toHaveBeenLastCalledWith(
        exitKeyframes,
        expect.objectContaining({ duration: 150, easing: 'ease-out', delay: 7 }),
      );
      unmount();

      const halfExitMotion: PresenceMotionFn<{ duration?: number; exitDuration?: number }> = ({
        duration = 300,
        exitDuration = duration / 2,
      }) => ({
        enter: { ...options, keyframes: enterKeyframes, duration },
        exit: { ...options, keyframes: exitKeyframes, duration: exitDuration },
      });
      const HalfExit = createPresenceComponent(halfExitMotion);
      render(
        <HalfExit.Out duration={400}>
          <ElementMock />
        </HalfExit.Out>,
      );
      expect(animateMock).toHaveBeenLastCalledWith(exitKeyframes, expect.objectContaining({ duration: 200 }));
    });

    it('forwards explicit ordinary .Out timing ahead of variant defaults when poseProps is provided', () => {
      const TimingOnly = createPresenceComponent(posedMotion, { poseProps: [] });
      const TimingOnlyVariant = createPresenceComponentVariant(TimingOnly, {
        exitDuration: 150,
        exitEasing: 'ease-out',
        exitDelay: 7,
      });
      const child = <div />;
      // Empty poseProps opts into .Out timing forwarding without narrowing .In props.
      <TimingOnlyVariant.In exitDuration={150}>{child}</TimingOnlyVariant.In>;

      const { animateMock, ElementMock } = createElementMock();
      render(
        <TimingOnlyVariant.Out duration={123} easing="linear" delay={25}>
          <ElementMock />
        </TimingOnlyVariant.Out>,
      );
      expect(animateMock).toHaveBeenLastCalledWith(
        exitKeyframes,
        expect.objectContaining({ duration: 123, easing: 'linear', delay: 25 }),
      );
    });

    it('preserves explicit exit timing (including 0) when poseProps is provided', () => {
      const { animateMock, ElementMock } = createElementMock();
      render(
        <TestPresence.Out duration={123} easing="linear" delay={25} exitDuration={0} exitEasing="ease-in" exitDelay={0}>
          <ElementMock />
        </TestPresence.Out>,
      );
      expect(animateMock).toHaveBeenLastCalledWith(
        exitKeyframes,
        expect.objectContaining({ duration: 0, easing: 'ease-in', delay: 0 }),
      );
    });

    it('does not mutate caller timing parameters when forwarding .Out timing', () => {
      const { container } = render(<div />);
      const params = Object.freeze({ element: container, duration: 123, easing: 'linear', delay: 25 });
      expect(TestPresence.Out[MOTION_DEFINITION](params)).toEqual(
        expect.objectContaining({ duration: 123, easing: 'linear', delay: 25 }),
      );
      expect(params).not.toHaveProperty('exitDuration');
      expect(params).not.toHaveProperty('exitEasing');
      expect(params).not.toHaveProperty('exitDelay');
    });

    it('rejects incompatible pose property values', () => {
      const mixedMotion: PresenceMotionFn<{
        from?: number;
        present?: number;
        to?: number;
        fromText?: string;
        presentText?: string;
        toText?: string;
        enabled?: boolean;
      }> = () => ({
        enter: { ...options, keyframes: enterKeyframes },
        exit: { ...options, keyframes: exitKeyframes },
      });
      const Mixed = createPresenceComponent(mixedMotion, {
        poseProps: [
          { from: 'from', in: 'present', to: 'to' },
          [{ from: 'fromText', in: 'presentText', to: 'toText', neutral: '0px' }],
        ],
      });
      // @ts-expect-error all mapped present props are excluded from directional components
      <Mixed.In present={1}>
        <div />
      </Mixed.In>;
      // @ts-expect-error all mapped present props are excluded from directional components
      <Mixed.Out presentText="0px">
        <div />
      </Mixed.Out>;
      createPresenceComponent(mixedMotion, {
        poseProps: [
          // @ts-expect-error a string source cannot map to a numeric present prop
          { from: 'fromText', in: 'present', to: 'to' },
          // @ts-expect-error numeric endpoints cannot map to a string present prop
          { from: 'from', in: 'presentText', to: 'to' },
          // @ts-expect-error a string destination cannot map to a numeric present prop
          { from: 'from', in: 'present', to: 'toText' },
          // @ts-expect-error a boolean source cannot map to a numeric present prop
          { from: 'enabled', in: 'present', to: 'to' },
          // @ts-expect-error from and to must be distinct keys
          { from: 'from', to: 'from' },
          // @ts-expect-error the present prop cannot be mapped as its own source
          { from: 'present', in: 'present', to: 'to' },
          // @ts-expect-error the present prop cannot be mapped as its own destination
          { from: 'from', in: 'present', to: 'present' },
          // @ts-expect-error neutral only applies to coupled multi-axis groups
          { from: 'from', in: 'present', to: 'to', neutral: 0 },
          [
            // @ts-expect-error a numeric mapping requires a numeric neutral value
            { from: 'from', in: 'present', to: 'to', neutral: '0px' },
            // @ts-expect-error a string mapping requires a string neutral value
            { from: 'fromText', in: 'presentText', to: 'toText', neutral: 0 },
          ],
        ],
      });
    });

    it('rejects required pose parameters and preserves required exit timing on directional components', () => {
      const requiredPresentMotion: PresenceMotionFn<{
        from?: string;
        present: string;
        to?: string;
      }> = ({ from = '0px', present, to = from }) => ({
        enter: { ...options, keyframes: [{ transform: from }, { transform: present.trim() }] },
        exit: { ...options, keyframes: [{ transform: present.trim() }, { transform: to }] },
      });
      createPresenceComponent(requiredPresentMotion, {
        poseProps: [
          // @ts-expect-error required present prop cannot be omitted by poseProps
          { from: 'from', in: 'present', to: 'to' },
        ],
      });

      const requiredFromMotion: PresenceMotionFn<{
        from: string;
        present?: string;
        to?: string;
      }> = ({ from, present = '0px', to = from }) => ({
        enter: { ...options, keyframes: [{ transform: from.trim() }, { transform: present }] },
        exit: { ...options, keyframes: [{ transform: present }, { transform: to }] },
      });
      createPresenceComponent(requiredFromMotion, {
        poseProps: [
          // @ts-expect-error required from prop cannot be omitted by poseProps
          { from: 'from', in: 'present', to: 'to' },
        ],
      });

      const requiredToMotion: PresenceMotionFn<{
        from?: string;
        present?: string;
        to: string;
      }> = ({ from = '0px', present = '0px', to }) => ({
        enter: { ...options, keyframes: [{ transform: from }, { transform: present }] },
        exit: { ...options, keyframes: [{ transform: present }, { transform: to.trim() }] },
      });
      createPresenceComponent(requiredToMotion, {
        poseProps: [
          // @ts-expect-error required to prop cannot be omitted by poseProps
          { from: 'from', in: 'present', to: 'to' },
        ],
      });

      const requiredExitDurationMotion: PresenceMotionFn<{
        from?: number;
        present?: number;
        to?: number;
        duration?: number;
        exitDuration: number;
        easing?: string;
        exitEasing?: string;
      }> = ({ from = 0, present = 1, to = from, exitDuration, exitEasing = 'linear' }) => ({
        enter: { ...options, keyframes: [{ opacity: from }, { opacity: present }] },
        exit: {
          ...options,
          keyframes: [{ opacity: present }, { opacity: to }],
          duration: exitDuration,
          easing: exitEasing,
        },
      });
      // Non-empty poseProps strips exit* timing keys on .In at runtime, so required exitDuration is rejected.
      createPresenceComponent(requiredExitDurationMotion, {
        poseProps: [
          // @ts-expect-error required exitDuration is incompatible with non-empty poseProps
          { from: 'from', in: 'present', to: 'to' },
        ],
      });
      // Empty poseProps: [] preserves .In's full prop surface (and does not strip exit*), so required exitDuration is allowed.
      const RequiredExitTiming = createPresenceComponent(requiredExitDurationMotion, {
        poseProps: [],
      });
      const child = <div />;
      // @ts-expect-error required exitDuration stays required on .In when poseProps is empty
      <RequiredExitTiming.In from={0.2}>{child}</RequiredExitTiming.In>;
      <RequiredExitTiming.In from={0.2} exitDuration={150} exitEasing="linear">
        {child}
      </RequiredExitTiming.In>;
    });

    it('enforces union-safe poseProps validation and preserves discriminated-union correlation on .In and .Out', () => {
      const child = <div />;

      // 1. Key optional in one union branch and required in another must be rejected.
      type MixedRequiredUnion =
        | { kind: 'simple'; from?: string; present?: string; to?: string; extra?: string }
        | { kind: 'custom'; from?: string; present: string; to?: string };
      const mixedRequiredFn: PresenceMotionFn<MixedRequiredUnion> = () => ({
        enter: { ...options, keyframes: enterKeyframes },
        exit: { ...options, keyframes: exitKeyframes },
      });
      createPresenceComponent(mixedRequiredFn, {
        poseProps: [
          // @ts-expect-error present is required in the 'custom' branch
          { from: 'from', in: 'present', to: 'to' },
        ],
      });
      createPresenceComponent(mixedRequiredFn, {
        poseProps: [
          // @ts-expect-error extra is absent from the 'custom' branch
          { from: 'from', in: 'extra', to: 'to' },
        ],
      });
      // Control: mapping only universally optional common keys succeeds.
      const ValidUnionPose = createPresenceComponent(mixedRequiredFn, {
        poseProps: [{ from: 'from', to: 'to' }],
      });
      <ValidUnionPose.In kind="custom" present="1" from="0">
        {child}
      </ValidUnionPose.In>;
      // @ts-expect-error present stays required in the 'custom' branch
      <ValidUnionPose.In kind="custom" from="0">
        {child}
      </ValidUnionPose.In>;

      // 2. Branch-required exitDuration is rejected with non-empty poseProps (since .In strips exit* at runtime),
      // allowed with poseProps: [], and unions where only some branches declare exitDuration are rejected because
      // .Out timing forwarding could forge an exitDuration discriminator from an ordinary duration spread.
      type MixedExitUnion = { from?: number; present?: number; to?: number; duration?: number } & (
        | { kind: 'auto'; exitDuration?: number }
        | { kind: 'manual'; exitDuration: number }
      );
      const mixedExitFn: PresenceMotionFn<MixedExitUnion> = () => ({
        enter: { ...options, keyframes: enterKeyframes },
        exit: { ...options, keyframes: exitKeyframes },
      });
      createPresenceComponent(mixedExitFn, {
        poseProps: [
          // @ts-expect-error exitDuration is required in the 'manual' branch
          { from: 'from', in: 'present', to: 'to' },
        ],
      });
      const MixedExitTimingOnly = createPresenceComponent(mixedExitFn, {
        poseProps: [],
      });
      <MixedExitTimingOnly.In kind="auto" from={0}>
        {child}
      </MixedExitTimingOnly.In>;
      <MixedExitTimingOnly.In kind="manual" exitDuration={150} from={0}>
        {child}
      </MixedExitTimingOnly.In>;
      // @ts-expect-error exitDuration is required in the 'manual' branch
      <MixedExitTimingOnly.In kind="manual" from={0}>
        {child}
      </MixedExitTimingOnly.In>;

      type BranchOptionalExitUnion = { from?: number; present?: number; to?: number } & (
        | { kind: 'auto' }
        | { kind: 'manual'; exitDuration?: number }
      );
      const branchOptionalExitFn: PresenceMotionFn<BranchOptionalExitUnion> = () => ({
        enter: { ...options, keyframes: enterKeyframes },
        exit: { ...options, keyframes: exitKeyframes },
      });
      createPresenceComponent(branchOptionalExitFn, {
        // @ts-expect-error exitDuration missing in 'auto' branch would allow .Out spread forwarding to forge it
        poseProps: [{ from: 'from', in: 'present', to: 'to' }],
      });

      // 3. Per-branch value-type compatibility rejects swapped types across union branches.
      type SwappedUnion = { kind: 'a'; from?: number; to?: string } | { kind: 'b'; from?: string; to?: number };
      const swappedFn: PresenceMotionFn<SwappedUnion> = () => ({
        enter: { ...options, keyframes: enterKeyframes },
        exit: { ...options, keyframes: exitKeyframes },
      });
      createPresenceComponent(swappedFn, {
        poseProps: [
          // @ts-expect-error from and to do not share a value type within each branch
          { from: 'from', to: 'to' },
        ],
      });

      // 4. Coupled multi-axis neutral must be assignable in every union branch.
      type MultiTypeAxes =
        | { kind: 'num'; fromX?: number; toX?: number; fromY?: number; toY?: number }
        | { kind: 'str'; fromX?: string; toX?: string; fromY?: string; toY?: string };
      const multiTypeFn: PresenceMotionFn<MultiTypeAxes> = () => ({
        enter: { ...options, keyframes: enterKeyframes },
        exit: { ...options, keyframes: exitKeyframes },
      });
      createPresenceComponent(multiTypeFn, {
        poseProps: [
          [
            // @ts-expect-error 0 is not assignable to string in the 'str' branch
            { from: 'fromX', to: 'toX', neutral: 0 },
          ],
        ],
      });

      type OverlappingAxes =
        | { kind: 'left'; fromX?: 'x' | 'y'; toX?: 'x' | 'y'; fromY?: 'x' | 'y'; toY?: 'x' | 'y' }
        | { kind: 'right'; fromX?: 'y' | 'z'; toX?: 'y' | 'z'; fromY?: 'y' | 'z'; toY?: 'y' | 'z' };
      const overlappingFn: PresenceMotionFn<OverlappingAxes> = () => ({
        enter: { ...options, keyframes: enterKeyframes },
        exit: { ...options, keyframes: exitKeyframes },
      });
      createPresenceComponent(overlappingFn, {
        poseProps: [
          [
            { from: 'fromX', to: 'toX', neutral: 'y' },
            { from: 'fromY', to: 'toY', neutral: 'y' },
          ],
        ],
      });
      createPresenceComponent(overlappingFn, {
        poseProps: [
          [
            // @ts-expect-error 'x' is not assignable to 'y' | 'z' in the 'right' branch
            { from: 'fromX', to: 'toX', neutral: 'x' },
          ],
        ],
      });

      // 5. Discriminated-union correlation and branch-only props survive on .In, .Out, and variants.
      type DiscriminatedParams = { from?: number; present?: number; to?: number } & (
        | { kind: 'numeric'; value: number; step?: number }
        | { kind: 'text'; value: string; uppercase?: boolean }
      );
      const discriminatedFn: PresenceMotionFn<DiscriminatedParams> = () => ({
        enter: { ...options, keyframes: enterKeyframes },
        exit: { ...options, keyframes: exitKeyframes },
      });
      const Discriminated = createPresenceComponent(discriminatedFn, {
        poseProps: [{ from: 'from', in: 'present', to: 'to' }],
      });
      const DiscriminatedVariant = createPresenceComponentVariant(Discriminated, { present: 1 });

      <Discriminated.In kind="numeric" value={42} step={2} from={0}>
        {child}
      </Discriminated.In>;
      <Discriminated.Out kind="text" value="ok" uppercase to={0}>
        {child}
      </Discriminated.Out>;
      <DiscriminatedVariant.In kind="text" value="ok" uppercase from={0}>
        {child}
      </DiscriminatedVariant.In>;
      <DiscriminatedVariant.Out kind="numeric" value={42} step={2} to={0}>
        {child}
      </DiscriminatedVariant.Out>;

      // @ts-expect-error value must be number when kind="numeric" on .In
      <Discriminated.In kind="numeric" value="not a number">
        {child}
      </Discriminated.In>;
      // @ts-expect-error value must be string when kind="text" on .Out
      <Discriminated.Out kind="text" value={123}>
        {child}
      </Discriminated.Out>;
      // @ts-expect-error variant .In preserves discriminated-union correlation
      <DiscriminatedVariant.In kind="numeric" value="not a number">
        {child}
      </DiscriminatedVariant.In>;
      // @ts-expect-error variant .Out preserves discriminated-union correlation
      <DiscriminatedVariant.Out kind="text" value={123}>
        {child}
      </DiscriminatedVariant.Out>;
      // @ts-expect-error mapped pose props remain omitted on discriminated union .In
      <Discriminated.In kind="numeric" value={42} to={0}>
        {child}
      </Discriminated.In>;
      // @ts-expect-error mapped pose props remain omitted on discriminated union .Out
      <Discriminated.Out kind="text" value="ok" from={0}>
        {child}
      </Discriminated.Out>;
    });

    it('infers poseProps keys when motion parameters are annotated on the motion function', () => {
      type CustomParams = {
        fromOpacity?: number;
        inOpacity?: number;
        toOpacity?: number;
      };
      const InlineTyped = createPresenceComponent(
        ({ fromOpacity = 0, inOpacity = 1, toOpacity = fromOpacity }: { element: HTMLElement } & CustomParams) => ({
          enter: { ...options, keyframes: [{ opacity: fromOpacity }, { opacity: inOpacity }] },
          exit: { ...options, keyframes: [{ opacity: inOpacity }, { opacity: toOpacity }] },
        }),
        { poseProps: [{ from: 'fromOpacity', in: 'inOpacity', to: 'toOpacity' }] },
      );
      const child = <div />;
      <InlineTyped.In fromOpacity={0.2}>{child}</InlineTyped.In>;
      // @ts-expect-error .In omits mapped toOpacity inferred from poseProps
      <InlineTyped.In toOpacity={0.4}>{child}</InlineTyped.In>;
      // @ts-expect-error .Out omits mapped inOpacity inferred from poseProps
      <InlineTyped.Out inOpacity={0.8}>{child}</InlineTyped.Out>;
    });

    it('enforces Prism-strict directional prop contracts and preserves generic assignability without poseProps', () => {
      const child = <div />;
      <TestPresence from={0.2} present={0.7} to={0.4}>
        {child}
      </TestPresence>;
      <TestPresence.In from={0.2} duration={200} easing="linear" delay={10}>
        {child}
      </TestPresence.In>;
      <TestPresence.Out
        to={0.4}
        duration={200}
        exitDuration={150}
        easing="linear"
        exitEasing="ease-in"
        delay={10}
        exitDelay={5}
      >
        {child}
      </TestPresence.Out>;

      // @ts-expect-error the present pose belongs to the presence component
      <TestPresence.In present={0.7}>{child}</TestPresence.In>;
      // @ts-expect-error .In rejects exit destination poses
      <TestPresence.In to={0.4}>{child}</TestPresence.In>;
      // @ts-expect-error .In rejects exitDuration
      <TestPresence.In exitDuration={150}>{child}</TestPresence.In>;
      // @ts-expect-error .In rejects exitEasing
      <TestPresence.In exitEasing="linear">{child}</TestPresence.In>;
      // @ts-expect-error .In rejects exitDelay
      <TestPresence.In exitDelay={10}>{child}</TestPresence.In>;

      // @ts-expect-error the present pose belongs to the presence component
      <TestPresence.Out present={0.7}>{child}</TestPresence.Out>;
      // @ts-expect-error .Out rejects enter source poses
      <TestPresence.Out from={0.2}>{child}</TestPresence.Out>;

      const Variant = createPresenceComponentVariant(TestPresence, { present: 0.7 });
      // @ts-expect-error variants retain .In present exclusion
      <Variant.In present={0.7}>{child}</Variant.In>;
      // @ts-expect-error variants retain .In destination exclusion
      <Variant.In to={0.4}>{child}</Variant.In>;
      // @ts-expect-error variants retain .In exitDuration exclusion
      <Variant.In exitDuration={150}>{child}</Variant.In>;
      // @ts-expect-error variants retain .Out source exclusion
      <Variant.Out from={0.2}>{child}</Variant.Out>;
      // @ts-expect-error variant parameters must be declared by the original definition
      createPresenceComponentVariant(TestPresence, { unknown: 1 });

      // Existing 1-type-arg generic code and components without poseProps keep MotionComponent<MotionParams>.
      const getDirectional = <P extends Record<string, MotionParam>>(
        component: PresenceComponent<P>,
      ): { In: MotionComponent<P>; Out: MotionComponent<P> } => ({
        In: component.In,
        Out: component.Out,
      });
      const Plain = createPresenceComponent(posedMotion);
      expect(getDirectional(Plain)).toEqual({ In: Plain.In, Out: Plain.Out });
      <Plain.In exitDuration={150}>{child}</Plain.In>;
    });

    it('supports optional in pose props for DOM-measured presence components', () => {
      const sizeMotion: PresenceMotionFn<{
        fromSize?: string;
        toSize?: string;
        duration?: number;
        exitDuration?: number;
      }> = ({ fromSize = '0px', toSize = fromSize, duration = 200, exitDuration = duration }) => ({
        enter: { ...options, keyframes: [{ maxHeight: fromSize }, { maxHeight: '100px' }], duration },
        exit: { ...options, keyframes: [{ maxHeight: '100px' }, { maxHeight: toSize }], duration: exitDuration },
      });
      const SizePresence = createPresenceComponent(sizeMotion, {
        poseProps: [{ from: 'fromSize', to: 'toSize' }],
      });

      const child = <div />;
      // @ts-expect-error .In rejects toSize when poseProps maps { from, to } without in
      <SizePresence.In toSize="12px">{child}</SizePresence.In>;
      // @ts-expect-error .In rejects exitDuration when poseProps maps { from, to } without in
      <SizePresence.In exitDuration={150}>{child}</SizePresence.In>;
      // @ts-expect-error .Out rejects fromSize when poseProps maps { from, to } without in
      <SizePresence.Out fromSize="12px">{child}</SizePresence.Out>;

      const { animateMock, ElementMock } = createElementMock();
      const { unmount } = render(
        <SizePresence.In fromSize="12px" duration={180}>
          <ElementMock />
        </SizePresence.In>,
      );
      expect(animateMock).toHaveBeenLastCalledWith(
        [{ maxHeight: '12px' }, { maxHeight: '100px' }],
        expect.objectContaining({ duration: 180 }),
      );
      unmount();
      render(
        <SizePresence.Out toSize="24px" duration={140}>
          <ElementMock />
        </SizePresence.Out>,
      );
      expect(animateMock).toHaveBeenLastCalledWith(
        [{ maxHeight: '100px' }, { maxHeight: '24px' }],
        expect.objectContaining({ duration: 140 }),
      );
    });

    it('uses directional endpoints without runtime endpoint remapping', () => {
      const { animateMock, ElementMock } = createElementMock();
      const { unmount } = render(
        <TestPresence.In from={0.2} duration={180}>
          <ElementMock />
        </TestPresence.In>,
      );
      expect(animateMock).toHaveBeenLastCalledWith(
        [{ opacity: 0.2 }, { opacity: 1 }],
        expect.objectContaining({ duration: 180 }),
      );
      unmount();
      render(
        <TestPresence.Out to={0.4} duration={123} easing="ease-in" delay={25}>
          <ElementMock />
        </TestPresence.Out>,
      );
      expect(animateMock).toHaveBeenLastCalledWith(
        [{ opacity: 1 }, { opacity: 0.4 }],
        expect.objectContaining({ duration: 123, easing: 'ease-in', delay: 25 }),
      );
    });

    it('keeps the main component presence-only with independent enter and exit endpoints', () => {
      const { animateMock, ElementMock } = createElementMock();
      const onMotionStart = jest.fn();
      const { rerender } = render(
        <TestPresence from={0.2} present={0.7} to={0.4} visible={false} onMotionStart={onMotionStart}>
          <ElementMock />
        </TestPresence>,
      );
      expect(onMotionStart).not.toHaveBeenCalled();
      rerender(
        <TestPresence from={0.2} present={0.7} to={0.4} visible onMotionStart={onMotionStart}>
          <ElementMock />
        </TestPresence>,
      );
      expect(animateMock).toHaveBeenLastCalledWith([{ opacity: 0.2 }, { opacity: 0.7 }], expect.any(Object));
      rerender(
        <TestPresence from={0.2} present={0.7} to={0.4} visible={false} onMotionStart={onMotionStart}>
          <ElementMock />
        </TestPresence>,
      );
      expect(animateMock).toHaveBeenLastCalledWith([{ opacity: 0.7 }, { opacity: 0.4 }], expect.any(Object));
      expect(onMotionStart).toHaveBeenLastCalledWith(null, { direction: 'exit' });
    });

    it('applies directional endpoints and exit timing before nested variant defaults', () => {
      const Variant = createPresenceComponentVariant(TestPresence, {
        from: 0.2,
        present: 0.7,
        to: 0.4,
        duration: 250,
        exitDuration: 150,
      });
      const Nested = createPresenceComponentVariant(Variant, { easing: 'ease-out' });
      const { animateMock, ElementMock } = createElementMock();
      const { unmount } = render(
        <Nested.In from={0.3}>
          <ElementMock />
        </Nested.In>,
      );
      expect(animateMock).toHaveBeenLastCalledWith(
        [{ opacity: 0.3 }, { opacity: 0.7 }],
        expect.objectContaining({ duration: 250, easing: 'ease-out' }),
      );
      unmount();
      render(
        <Nested.Out to={0} duration={123}>
          <ElementMock />
        </Nested.Out>,
      );
      expect(animateMock).toHaveBeenLastCalledWith(
        [{ opacity: 0.7 }, { opacity: 0 }],
        expect.objectContaining({ duration: 123 }),
      );
    });

    it('fills omitted axes within a coupled pose group without affecting independent poses', () => {
      const axisMotion: PresenceMotionFn<{
        fromScale?: number;
        inScale?: number;
        toScale?: number;
        fromX?: string;
        fromY?: string;
        inX?: string;
        inY?: string;
        toX?: string;
        toY?: string;
      }> = ({
        fromScale = 0.9,
        inScale = 1,
        toScale = fromScale,
        fromX = '0px',
        fromY = '0px',
        inX = '0px',
        inY = '0px',
        toX = fromX,
        toY = fromY,
      }) => ({
        enter: {
          ...options,
          keyframes: [
            { scale: fromScale, translate: `${fromX} ${fromY}` },
            { scale: inScale, translate: `${inX} ${inY}` },
          ],
        },
        exit: {
          ...options,
          keyframes: [
            { scale: inScale, translate: `${inX} ${inY}` },
            { scale: toScale, translate: `${toX} ${toY}` },
          ],
        },
      });
      const Axis = createPresenceComponent(axisMotion, {
        poseProps: [
          { from: 'fromScale', in: 'inScale', to: 'toScale' },
          [
            { from: 'fromX', in: 'inX', to: 'toX', neutral: '0px' },
            { from: 'fromY', in: 'inY', to: 'toY', neutral: '0px' },
          ],
        ],
      });
      const Variant = createPresenceComponentVariant(Axis, { fromY: '-8px', inY: '7px', toY: '16px' });
      const { animateMock, ElementMock } = createElementMock();
      const { unmount } = render(
        <Variant.In fromX="24px">
          <ElementMock />
        </Variant.In>,
      );
      expect(animateMock).toHaveBeenLastCalledWith(
        [
          { scale: 0.9, translate: '24px 0px' },
          { scale: 1, translate: '0px 7px' },
        ],
        options,
      );
      unmount();
      const { unmount: unmountOut } = render(
        <Variant.Out toX="12px">
          <ElementMock />
        </Variant.Out>,
      );
      expect(animateMock).toHaveBeenLastCalledWith(
        [
          { scale: 1, translate: '0px 7px' },
          { scale: 0.9, translate: '12px 0px' },
        ],
        options,
      );
      unmountOut();
      render(
        <Variant toX="24px" visible={false}>
          <ElementMock />
        </Variant>,
      );
      expect(animateMock).toHaveBeenLastCalledWith(
        [
          { scale: 1, translate: '0px 7px' },
          { scale: 0.9, translate: '24px 0px' },
        ],
        options,
      );
    });

    it('completes coupled multi-axis groups when in is omitted', () => {
      const boxMotion: PresenceMotionFn<{
        fromW?: string;
        fromH?: string;
        toW?: string;
        toH?: string;
      }> = ({ fromW = '0px', fromH = '0px', toW = fromW, toH = fromH }) => ({
        enter: {
          ...options,
          keyframes: [
            { width: fromW, height: fromH },
            { width: '100px', height: '100px' },
          ],
        },
        exit: {
          ...options,
          keyframes: [
            { width: '100px', height: '100px' },
            { width: toW, height: toH },
          ],
        },
      });
      const Box = createPresenceComponent(boxMotion, {
        poseProps: [
          [
            { from: 'fromW', to: 'toW', neutral: '0px' },
            { from: 'fromH', to: 'toH', neutral: '0px' },
          ],
        ],
      });
      const Variant = createPresenceComponentVariant(Box, { fromH: '20px', toH: '40px' });
      const { animateMock, ElementMock } = createElementMock();
      const { unmount } = render(
        <Variant.In fromW="10px">
          <ElementMock />
        </Variant.In>,
      );
      expect(animateMock).toHaveBeenLastCalledWith(
        [
          { width: '10px', height: '0px' },
          { width: '100px', height: '100px' },
        ],
        options,
      );
      unmount();
      render(
        <Variant.Out toW="30px">
          <ElementMock />
        </Variant.Out>,
      );
      expect(animateMock).toHaveBeenLastCalledWith(
        [
          { width: '100px', height: '100px' },
          { width: '30px', height: '0px' },
        ],
        options,
      );
    });

    it('satisfies directional prop soundness ([DirectionalProps] extends [MotionParams]) across union and object shapes', () => {
      type MotionParamsOf<Component> = Component extends MotionComponent<infer Params> ? Params : never;
      type AssertTrue<T extends true> = T;
      type IsSound<DirectionalParams, MotionParams> = [DirectionalParams] extends [never]
        ? false
        : [DirectionalParams] extends [MotionParams]
        ? true
        : false;
      const stubMotion = () => ({
        enter: { ...options, keyframes: enterKeyframes },
        exit: { ...options, keyframes: exitKeyframes },
      });

      // 1. Plain object
      type PlainParams = {
        from?: number;
        present?: number;
        to?: number;
        duration?: number;
        exitDuration?: number;
      };
      const Plain = createPresenceComponent(stubMotion as PresenceMotionFn<PlainParams>, {
        poseProps: [{ from: 'from', in: 'present', to: 'to' }],
      });
      type PlainInSound = AssertTrue<IsSound<MotionParamsOf<typeof Plain.In>, PlainParams>>;
      type PlainOutSound = AssertTrue<IsSound<MotionParamsOf<typeof Plain.Out>, PlainParams>>;

      // 2. Two-branch union with keys optional in both branches
      type OptionalUnionParams =
        | { kind: 'a'; from?: number; present?: number; to?: number }
        | { kind: 'b'; from?: number; present?: number; to?: number };
      const OptionalUnion = createPresenceComponent(stubMotion as PresenceMotionFn<OptionalUnionParams>, {
        poseProps: [{ from: 'from', in: 'present', to: 'to' }],
      });
      type OptionalUnionInSound = AssertTrue<IsSound<MotionParamsOf<typeof OptionalUnion.In>, OptionalUnionParams>>;
      type OptionalUnionOutSound = AssertTrue<IsSound<MotionParamsOf<typeof OptionalUnion.Out>, OptionalUnionParams>>;

      // 3. Union where a candidate key is required in one branch (rejected as mapping; Sound holds for accepted mappings)
      type RequiredInOneBranch =
        | { kind: 'a'; from?: number; to?: number; present?: number }
        | { kind: 'b'; from?: number; to?: number; present: number };
      createPresenceComponent(stubMotion as PresenceMotionFn<RequiredInOneBranch>, {
        poseProps: [
          // @ts-expect-error present is required in the 'b' branch and cannot be mapped
          { from: 'from', in: 'present', to: 'to' },
        ],
      });
      const RequiredInOneBranchValid = createPresenceComponent(stubMotion as PresenceMotionFn<RequiredInOneBranch>, {
        poseProps: [{ from: 'from', to: 'to' }],
      });
      type RequiredInOneBranchInSound = AssertTrue<
        IsSound<MotionParamsOf<typeof RequiredInOneBranchValid.In>, RequiredInOneBranch>
      >;
      type RequiredInOneBranchOutSound = AssertTrue<
        IsSound<MotionParamsOf<typeof RequiredInOneBranchValid.Out>, RequiredInOneBranch>
      >;

      // 4. Union where a candidate key is absent from one branch
      type AbsentInOneBranch =
        | { kind: 'a'; from?: number; to?: number; extra?: number }
        | { kind: 'b'; from?: number; to?: number };
      createPresenceComponent(stubMotion as PresenceMotionFn<AbsentInOneBranch>, {
        poseProps: [
          // @ts-expect-error extra is absent from the 'b' branch and cannot be mapped
          { from: 'from', in: 'extra', to: 'to' },
        ],
      });
      const AbsentInOneBranchValid = createPresenceComponent(stubMotion as PresenceMotionFn<AbsentInOneBranch>, {
        poseProps: [{ from: 'from', to: 'to' }],
      });
      type AbsentInOneBranchInSound = AssertTrue<
        IsSound<MotionParamsOf<typeof AbsentInOneBranchValid.In>, AbsentInOneBranch>
      >;
      type AbsentInOneBranchOutSound = AssertTrue<
        IsSound<MotionParamsOf<typeof AbsentInOneBranchValid.Out>, AbsentInOneBranch>
      >;

      // 5. Required property whose type includes undefined (e.g. `any`, which satisfies MotionParam and includes
      // undefined, must still be treated as required so it cannot be mapped or stripped)
      type RequiredUndefinedParams = {
        from?: number;
        to?: number;
        duration?: number;
        exitDuration?: number;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        mode: any;
      };
      createPresenceComponent(stubMotion as PresenceMotionFn<RequiredUndefinedParams>, {
        poseProps: [
          // @ts-expect-error mode is required (even though its type includes undefined) and cannot be mapped
          { from: 'from', in: 'mode', to: 'to' },
        ],
      });
      const RequiredUndefined = createPresenceComponent(stubMotion as PresenceMotionFn<RequiredUndefinedParams>, {
        poseProps: [{ from: 'from', to: 'to' }],
      });
      type RequiredUndefinedInSound = AssertTrue<
        IsSound<MotionParamsOf<typeof RequiredUndefined.In>, RequiredUndefinedParams>
      >;
      type RequiredUndefinedOutSound = AssertTrue<
        IsSound<MotionParamsOf<typeof RequiredUndefined.Out>, RequiredUndefinedParams>
      >;
      // Required `exitDuration: any` is also rejected on non-empty poseProps (allowed only on poseProps: []).
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      type RequiredAnyExitParams = { from?: number; to?: number; exitDuration: any };
      createPresenceComponent(stubMotion as PresenceMotionFn<RequiredAnyExitParams>, {
        poseProps: [
          // @ts-expect-error required exitDuration: any cannot be stripped on .In with non-empty poseProps
          { from: 'from', to: 'to' },
        ],
      });
      const RequiredAnyExitEmpty = createPresenceComponent(stubMotion as PresenceMotionFn<RequiredAnyExitParams>, {
        poseProps: [],
      });
      type RequiredAnyExitEmptyInSound = AssertTrue<
        IsSound<MotionParamsOf<typeof RequiredAnyExitEmpty.In>, RequiredAnyExitParams>
      >;

      // 6. Discriminated union intersected with pose keys
      type DiscriminatedPoseUnion = {
        from?: number;
        present?: number;
        to?: number;
        duration?: number;
        exitDuration?: number;
      } & ({ kind: 'numeric'; value: number; step?: number } | { kind: 'text'; value: string; uppercase?: boolean });
      const DiscriminatedPose = createPresenceComponent(stubMotion as PresenceMotionFn<DiscriminatedPoseUnion>, {
        poseProps: [{ from: 'from', in: 'present', to: 'to' }],
      });
      type DiscriminatedPoseInSound = AssertTrue<
        IsSound<MotionParamsOf<typeof DiscriminatedPose.In>, DiscriminatedPoseUnion>
      >;
      type DiscriminatedPoseOutSound = AssertTrue<
        IsSound<MotionParamsOf<typeof DiscriminatedPose.Out>, DiscriminatedPoseUnion>
      >;

      // 7. Union with branch-only props
      type BranchOnlyUnion =
        | { from?: number; to?: number; onlyA: number }
        | { from?: number; to?: number; onlyB: string };
      const BranchOnly = createPresenceComponent(stubMotion as PresenceMotionFn<BranchOnlyUnion>, {
        poseProps: [{ from: 'from', to: 'to' }],
      });
      type BranchOnlyInSound = AssertTrue<IsSound<MotionParamsOf<typeof BranchOnly.In>, BranchOnlyUnion>>;
      type BranchOnlyOutSound = AssertTrue<IsSound<MotionParamsOf<typeof BranchOnly.Out>, BranchOnlyUnion>>;

      // 8. Branch-required exit* keys are rejected with non-empty poseProps and preserved with poseProps: [];
      // tagged timing unions with branch-local compatible duration/exitDuration pairs remain accepted and sound.
      type BranchRequiredExitUnion = {
        from?: number;
        present?: number;
        to?: number;
        duration?: number;
        easing?: string;
      } & (
        | { kind: 'auto'; exitDuration?: number; exitEasing?: string }
        | { kind: 'manual'; exitDuration: number; exitEasing: string }
      );
      createPresenceComponent(stubMotion as PresenceMotionFn<BranchRequiredExitUnion>, {
        poseProps: [
          // @ts-expect-error branch-required exitDuration/exitEasing cannot be stripped on .In
          { from: 'from', in: 'present', to: 'to' },
        ],
      });
      const BranchRequiredExit = createPresenceComponent(stubMotion as PresenceMotionFn<BranchRequiredExitUnion>, {
        poseProps: [],
      });
      type BranchRequiredExitInSound = AssertTrue<
        IsSound<MotionParamsOf<typeof BranchRequiredExit.In>, BranchRequiredExitUnion>
      >;
      type BranchRequiredExitOutSound = AssertTrue<
        IsSound<MotionParamsOf<typeof BranchRequiredExit.Out>, BranchRequiredExitUnion>
      >;
      type TaggedTimingUnion = { from?: number; present?: number; to?: number } & (
        | { kind: 'fast'; duration?: 10; exitDuration?: 10 }
        | { kind: 'slow'; duration?: 20; exitDuration?: 20 }
      );
      const TaggedTimingEmpty = createPresenceComponent(stubMotion as PresenceMotionFn<TaggedTimingUnion>, {
        poseProps: [],
      });
      const TaggedTimingMapped = createPresenceComponent(stubMotion as PresenceMotionFn<TaggedTimingUnion>, {
        poseProps: [{ from: 'from', in: 'present', to: 'to' }],
      });
      type TaggedTimingEmptyInSound = AssertTrue<
        IsSound<MotionParamsOf<typeof TaggedTimingEmpty.In>, TaggedTimingUnion>
      >;
      type TaggedTimingEmptyOutSound = AssertTrue<
        IsSound<MotionParamsOf<typeof TaggedTimingEmpty.Out>, TaggedTimingUnion>
      >;
      type TaggedTimingMappedInSound = AssertTrue<
        IsSound<MotionParamsOf<typeof TaggedTimingMapped.In>, TaggedTimingUnion>
      >;
      type TaggedTimingMappedOutSound = AssertTrue<
        IsSound<MotionParamsOf<typeof TaggedTimingMapped.Out>, TaggedTimingUnion>
      >;
      expect(TaggedTimingEmpty).toBeDefined();
      expect(TaggedTimingMapped).toBeDefined();

      // 9. Spread props carrying incompatible omitted pose keys and exit* timing keys are stripped at runtime before
      // reaching presenceFn (while preserving variant defaults on those keys).
      type StringPoseParams = {
        from?: string;
        present?: string;
        to?: string;
        duration?: number;
        exitDuration?: number;
        easing?: string;
        exitEasing?: string;
        delay?: number;
        exitDelay?: number;
      };
      let receivedInSpread: Partial<StringPoseParams> | undefined;
      let receivedOutSpread: Partial<StringPoseParams> | undefined;
      const StringPose = createPresenceComponent(
        ((params: { element: HTMLElement } & StringPoseParams) => {
          receivedInSpread = params;
          receivedOutSpread = params;
          return {
            enter: {
              ...options,
              keyframes: [{ opacity: params.present ? Number(params.present.trim().length > 0) : 1 }],
              duration: params.exitDuration !== undefined ? Number(params.exitDuration.toFixed(0)) : 100,
            },
            exit: { ...options, keyframes: [{ opacity: params.from ? Number(params.from.trim().length > 0) : 0 }] },
          };
        }) as PresenceMotionFn<StringPoseParams>,
        { poseProps: [{ from: 'from', in: 'present', to: 'to' }] },
      );
      const StringPoseVariant = createPresenceComponentVariant(StringPose, {
        from: 'variantFrom',
        present: 'variantPresent',
        exitDuration: 150,
      });
      const { ElementMock } = createElementMock();
      const spreadIn = {
        from: '0px',
        present: 42,
        to: 99,
        exitDuration: 'bad',
        exitEasing: 123,
        exitDelay: 'bad',
      };
      const { unmount: unmountIn } = render(
        <StringPoseVariant.In {...spreadIn}>
          <ElementMock />
        </StringPoseVariant.In>,
      );
      expect(receivedInSpread?.from).toBe('0px');
      expect(receivedInSpread?.present).toBe('variantPresent');
      expect(Object.prototype.hasOwnProperty.call(receivedInSpread, 'to')).toBe(false);
      expect(receivedInSpread?.exitDuration).toBe(150);
      expect(Object.prototype.hasOwnProperty.call(receivedInSpread, 'exitEasing')).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(receivedInSpread, 'exitDelay')).toBe(false);
      unmountIn();

      const spreadOut = { to: '24px', from: 42, present: 99 };
      const { unmount: unmountOut } = render(
        <StringPoseVariant.Out {...spreadOut}>
          <ElementMock />
        </StringPoseVariant.Out>,
      );
      expect(receivedOutSpread?.to).toBe('24px');
      expect(receivedOutSpread?.from).toBe('variantFrom');
      expect(receivedOutSpread?.present).toBe('variantPresent');
      unmountOut();

      // 10. Index signatures, reserved keys, overlapping templates, and `any`-typed endpoints
      type IndexedParams = { [i: number]: number; 0: number; from?: number; to?: number };
      const Indexed = createPresenceComponent(stubMotion as PresenceMotionFn<IndexedParams>, {
        poseProps: [{ from: 'from', to: 'to' }],
      });
      type IndexedInSound = AssertTrue<IsSound<MotionParamsOf<typeof Indexed.In>, IndexedParams>>;
      type IndexedOutSound = AssertTrue<IsSound<MotionParamsOf<typeof Indexed.Out>, IndexedParams>>;
      const validIndexedIn: MotionParamsOf<typeof Indexed.In> = { 0: 1, from: 2 };
      expect(validIndexedIn[0]).toBe(1);
      // @ts-expect-error required literal key 0 must not be dropped alongside a numeric index signature
      const missingRequiredZero: MotionParamsOf<typeof Indexed.In> = { from: 2 };
      expect(missingRequiredZero).toBeDefined();
      // @ts-expect-error mapped opposite pose key 'to' is still omitted on .In alongside a numeric index signature
      const invalidIndexedInTo: MotionParamsOf<typeof Indexed.In> = { 0: 1, to: 2 };
      expect(invalidIndexedInTo).toBeDefined();
      createPresenceComponent(stubMotion as PresenceMotionFn<IndexedParams>, {
        poseProps: [
          // @ts-expect-error required numeric literal key 0 absorbed into [i: number] cannot be mapped in poseProps
          { from: 'from', to: 0 },
        ],
      });
      type TemplateIndexedParams = { [k: `x${string}`]: number; xReq: number; from?: number; to?: number };
      createPresenceComponent(stubMotion as PresenceMotionFn<TemplateIndexedParams>, {
        poseProps: [
          // @ts-expect-error required template-literal key absorbed into index signature cannot be mapped in poseProps
          { from: 'from', to: 'xReq' },
        ],
      });
      type OverlappingTemplateParams = { [k: `x${string}`]: number } & { xFrom?: number; to?: number };
      createPresenceComponent(stubMotion as PresenceMotionFn<OverlappingTemplateParams>, {
        poseProps: [
          // @ts-expect-error optional key shadowed by an overlapping template index signature cannot be mapped
          { from: 'xFrom', to: 'to' },
        ],
      });
      type NumericStringUnion =
        | { '0'?: number; from?: number; to?: number }
        | { 0: number; [k: `${number}`]: number; from?: number; to?: number };
      createPresenceComponent(stubMotion as PresenceMotionFn<NumericStringUnion>, {
        poseProps: [
          // @ts-expect-error '0' is optional in one branch but required numeric 0 in the other branch
          { from: '0', to: 'to' },
        ],
      });
      type ElementParam = { element?: number; to?: number };
      createPresenceComponent(stubMotion as PresenceMotionFn<ElementParam>, {
        poseProps: [
          // @ts-expect-error reserved 'element' runtime key cannot be mapped in poseProps
          { from: 'element', to: 'to' },
        ],
      });
      type AnyBranchUnion =
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        { kind: 'a'; from?: any; to?: number } | { kind: 'b'; from?: string; to?: number };
      createPresenceComponent(stubMotion as PresenceMotionFn<AnyBranchUnion>, {
        poseProps: [
          // @ts-expect-error `any`-typed endpoint cannot bypass per-branch compatibility checks
          { from: 'from', to: 'to' },
        ],
      });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      type SingleAnyEndpoint = { from?: any; to?: number };
      createPresenceComponent(stubMotion as PresenceMotionFn<SingleAnyEndpoint>, {
        poseProps: [
          // @ts-expect-error `any`-typed optional endpoint cannot be mapped in poseProps
          { from: 'from', to: 'to' },
        ],
      });
      type ProtoParams = { __proto__?: number; to?: number };
      createPresenceComponent(stubMotion as PresenceMotionFn<ProtoParams>, {
        poseProps: [
          // @ts-expect-error __proto__ cannot be mapped in poseProps
          { from: '__proto__', to: 'to' },
        ],
      });

      // 11. Timing keys (BasePresenceParams) cannot be mapped in poseProps, and .Out timing forwarding requires
      // ordinary timing keys to be assignable to their exit* counterparts in every union branch.
      createPresenceComponent(stubMotion as PresenceMotionFn<PlainParams>, {
        poseProps: [
          // @ts-expect-error timing keys cannot be mapped in poseProps
          { from: 'duration', to: 'exitDuration' },
        ],
      });
      createPresenceComponent(stubMotion as PresenceMotionFn<PlainParams>, {
        poseProps: [
          [
            // @ts-expect-error timing keys cannot be mapped in coupled poseProps groups
            { from: 'duration', to: 'exitDuration', neutral: 0 },
          ],
        ],
      });
      type IncompatibleTimingParams = { from?: number; to?: number; duration?: string; exitDuration?: number };
      createPresenceComponent(stubMotion as PresenceMotionFn<IncompatibleTimingParams>, {
        // @ts-expect-error duration (string) is not assignable to exitDuration (number) for .Out timing forwarding
        poseProps: [{ from: 'from', to: 'to' }],
      });
      createPresenceComponent(stubMotion as PresenceMotionFn<IncompatibleTimingParams>, {
        // @ts-expect-error empty poseProps: [] also opts .Out into timing forwarding and rejects incompatible timing
        poseProps: [],
      });
      type NarrowExitTimingParams = {
        from?: number;
        to?: number;
        duration?: number;
        exitDuration?: 0;
      };
      createPresenceComponent(stubMotion as PresenceMotionFn<NarrowExitTimingParams>, {
        // @ts-expect-error duration (number) is not assignable to narrowed exitDuration (0)
        poseProps: [{ from: 'from', to: 'to' }],
      });
      createPresenceComponent(stubMotion as PresenceMotionFn<NarrowExitTimingParams>, {
        // @ts-expect-error duration (number) is not assignable to narrowed exitDuration (0) even with poseProps: []
        poseProps: [],
      });
      type BranchIncompatibleTimingUnion = { from?: number; to?: number } & (
        | { kind: 'ok'; duration?: number; exitDuration?: number }
        | { kind: 'bad'; duration?: string; exitDuration?: number }
      );
      createPresenceComponent(stubMotion as PresenceMotionFn<BranchIncompatibleTimingUnion>, {
        // @ts-expect-error duration is incompatible with exitDuration in the 'bad' union branch
        poseProps: [],
      });

      // 12. PresenceComponent preserves contravariant inference for generic slot mergers
      // (regression test for react-drawer's mergePresenceSlots(backdropMotion, OverlaySurfaceBackdropMotion, { size })).
      type BaseBackdropParams = { duration?: number; outOpacity?: number };
      type EnhancedBackdropParams = { size: 'small' | 'medium' };
      const EnhancedBackdropMotion = createPresenceComponent(({ size }: EnhancedBackdropParams) => ({
        enter: { keyframes: enterKeyframes, duration: size === 'small' ? 100 : 200 },
        exit: { keyframes: exitKeyframes, duration: size === 'small' ? 100 : 200 },
      }));
      const mergeSlot = <
        BaseParams extends Record<string, MotionParam> = {},
        EnhancedParams extends Record<string, MotionParam> = {},
      >(
        inputSlot: PresenceMotionSlotProps<EnhancedParams> | null | undefined,
        Component: PresenceComponent<EnhancedParams>,
        params: EnhancedParams,
      ): PresenceMotionSlotProps<BaseParams> | null =>
        inputSlot === null || !Component
          ? null
          : ({ ...inputSlot, ...params } as unknown as PresenceMotionSlotProps<BaseParams>);
      const intersectedBackdropSlot:
        | (PresenceMotionSlotProps<EnhancedBackdropParams> & PresenceMotionSlotProps<BaseBackdropParams>)
        | undefined = undefined;
      const mergedBackdropSlot: PresenceMotionSlotProps<BaseBackdropParams> | null = mergeSlot(
        intersectedBackdropSlot,
        EnhancedBackdropMotion,
        { size: 'small' },
      );
      expect(mergedBackdropSlot).toBeDefined();
      // Concrete upcasts work across React 16–19; unresolved generic upcasts require React 19's FunctionComponent.
      const concreteUpcast: PresenceComponent<PlainParams> = Plain;
      expect(concreteUpcast).toBe(Plain);
      const upcastFixedOmit = <P extends { duration?: number; exitDuration?: number; from?: number; to?: number }>(
        component: PresenceComponent<P, 'to', 'from'>,
      ): PresenceComponent<P> => component;
      const upcastGenericOmit = <
        P extends Record<string, MotionParam>,
        InOmit extends PropertyKey,
        OutOmit extends PropertyKey,
      >(
        component: PresenceComponent<P, InOmit, OutOmit>,
      ): PresenceComponent<P> => component;
      expect(typeof upcastFixedOmit).toBe('function');
      expect(typeof upcastGenericOmit).toBe('function');

      // 13. createPresenceComponentVariant preserves distributive Partial<MotionParams> for union params
      type UnionVariantParams =
        | { kind: 'n'; value: number; step?: number; from?: number; to?: number }
        | { kind: 's'; value: string; upper?: boolean; from?: number; to?: number };
      const UnionPlain = createPresenceComponent(stubMotion as PresenceMotionFn<UnionVariantParams>);
      const UnionWithPose = createPresenceComponent(stubMotion as PresenceMotionFn<UnionVariantParams>, {
        poseProps: [{ from: 'from', to: 'to' }],
      });
      const UnionPlainVariantN = createPresenceComponentVariant(UnionPlain, { kind: 'n', step: 2 });
      const UnionPlainVariantS = createPresenceComponentVariant(UnionPlain, { kind: 's', upper: true });
      const UnionPoseVariantN = createPresenceComponentVariant(UnionWithPose, { kind: 'n', step: 2, from: 0 });
      expect(UnionPlainVariantN).toBeDefined();
      expect(UnionPlainVariantS).toBeDefined();
      expect(UnionPoseVariantN).toBeDefined();
      // @ts-expect-error value must match the 'n' union branch
      createPresenceComponentVariant(UnionPlain, { kind: 'n', value: 'bad' });
      // @ts-expect-error upper belongs to the 's' branch, not the 'n' branch
      createPresenceComponentVariant(UnionWithPose, { kind: 'n', upper: true });

      // 14. Cross-branch exit* discriminator forging is rejected whenever poseProps is configured
      type CrossBranchDurationUnion = { from?: number; to?: number } & (
        | { kind: 'a'; duration?: number }
        | { kind: 'b'; exitDuration?: number }
      );
      createPresenceComponent(stubMotion as PresenceMotionFn<CrossBranchDurationUnion>, {
        // @ts-expect-error duration in branch 'a' would forge branch 'b' discriminator exitDuration on .Out
        poseProps: [],
      });
      createPresenceComponent(stubMotion as PresenceMotionFn<CrossBranchDurationUnion>, {
        // @ts-expect-error duration in branch 'a' would forge branch 'b' discriminator exitDuration on .Out
        poseProps: [{ from: 'from', to: 'to' }],
      });
      type CrossBranchEasingUnion = { from?: number; to?: number } & (
        | { kind: 'a'; easing?: string }
        | { kind: 'b'; exitEasing?: string }
      );
      createPresenceComponent(stubMotion as PresenceMotionFn<CrossBranchEasingUnion>, {
        // @ts-expect-error easing in branch 'a' would forge branch 'b' discriminator exitEasing on .Out
        poseProps: [],
      });
      type CrossBranchDelayUnion = { from?: number; to?: number } & (
        | { kind: 'a'; delay?: number }
        | { kind: 'b'; exitDelay?: number }
      );
      createPresenceComponent(stubMotion as PresenceMotionFn<CrossBranchDelayUnion>, {
        // @ts-expect-error delay in branch 'a' would forge branch 'b' discriminator exitDelay on .Out
        poseProps: [],
      });

      // 15. Explicit 1-arg createPresenceComponent<P>(fn) without poseProps preserves full surface
      type IsEqual<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
      const ExplicitPlain = createPresenceComponent<PlainParams>(stubMotion);
      type ExplicitPlainInSound = AssertTrue<IsSound<MotionParamsOf<typeof ExplicitPlain.In>, PlainParams>>;
      type ExplicitPlainOutSound = AssertTrue<IsSound<MotionParamsOf<typeof ExplicitPlain.Out>, PlainParams>>;
      type ExplicitPlainInExact = AssertTrue<IsEqual<MotionParamsOf<typeof ExplicitPlain.In>, PlainParams>>;
      type ExplicitPlainOutExact = AssertTrue<IsEqual<MotionParamsOf<typeof ExplicitPlain.Out>, PlainParams>>;
      const ExplicitEmpty = createPresenceComponent<PlainParams>(stubMotion, { poseProps: [] });
      type ExplicitEmptyInSound = AssertTrue<IsSound<MotionParamsOf<typeof ExplicitEmpty.In>, PlainParams>>;
      type ExplicitEmptyOutSound = AssertTrue<IsSound<MotionParamsOf<typeof ExplicitEmpty.Out>, PlainParams>>;
      type ExplicitEmptyInExact = AssertTrue<IsEqual<MotionParamsOf<typeof ExplicitEmpty.In>, PlainParams>>;
      type ExplicitEmptyOutExact = AssertTrue<IsEqual<MotionParamsOf<typeof ExplicitEmpty.Out>, PlainParams>>;
      expect(ExplicitPlain).toBeDefined();
      expect(ExplicitEmpty).toBeDefined();

      // 16. Per-entry singleton key validation, empty coupled tuple rejection, widened & conditional poseProps
      type ThreePoseParams = {
        from?: number;
        present?: number;
        to?: number;
        alt?: number;
        duration?: number;
        exitDuration?: number;
      };
      createPresenceComponent(stubMotion as PresenceMotionFn<ThreePoseParams>, {
        poseProps: [
          // @ts-expect-error union-valued `to` key would over-omit at compile time
          { from: 'from', to: 'to' as 'to' | 'alt' },
        ],
      });
      createPresenceComponent(stubMotion as PresenceMotionFn<ThreePoseParams>, {
        poseProps: [
          // @ts-expect-error union-valued `from` key would over-omit at compile time
          { from: 'from' as 'from' | 'alt', to: 'to' },
        ],
      });
      createPresenceComponent(stubMotion as PresenceMotionFn<ThreePoseParams>, {
        poseProps: [
          // @ts-expect-error union-valued `in` key would over-omit at compile time
          { from: 'from', in: 'present' as 'present' | 'alt', to: 'to' },
        ],
      });
      createPresenceComponent(stubMotion as PresenceMotionFn<ThreePoseParams>, {
        poseProps: [
          // @ts-expect-error conditional `in?: Key | undefined` would omit compile-time prop when undefined at runtime
          { from: 'from', in: Math.random() > 0.5 ? ('present' as const) : undefined, to: 'to' },
        ],
      });
      createPresenceComponent(stubMotion as PresenceMotionFn<ThreePoseParams>, {
        poseProps: [
          [
            // @ts-expect-error union-valued key inside coupled group is rejected
            { from: 'from', to: 'to' as 'to' | 'alt', neutral: 0 },
          ],
        ],
      });
      createPresenceComponent(stubMotion as PresenceMotionFn<ThreePoseParams>, {
        poseProps: [
          // @ts-expect-error empty coupled group tuple is rejected
          [],
        ],
      });
      const widenedPoseProps: PresenceComponentOptions<PlainParams>['poseProps'] = [{ from: 'from', to: 'to' }];
      const WidenedComponent = createPresenceComponent(stubMotion as PresenceMotionFn<PlainParams>, {
        poseProps: widenedPoseProps,
      });
      type WidenedInSound = AssertTrue<IsSound<MotionParamsOf<typeof WidenedComponent.In>, PlainParams>>;
      type WidenedOutSound = AssertTrue<IsSound<MotionParamsOf<typeof WidenedComponent.Out>, PlainParams>>;
      type WidenedInExact = AssertTrue<IsEqual<MotionParamsOf<typeof WidenedComponent.In>, PlainParams>>;
      const condEmptyOrMapped =
        Math.random() > 0.5 ? ([] as const) : ([{ from: 'from' as const, to: 'to' as const }] as const);
      const CondEmptyOrMappedComponent = createPresenceComponent(stubMotion as PresenceMotionFn<PlainParams>, {
        poseProps: condEmptyOrMapped,
      });
      type CondEmptyInSound = AssertTrue<IsSound<MotionParamsOf<typeof CondEmptyOrMappedComponent.In>, PlainParams>>;
      type CondEmptyOutSound = AssertTrue<IsSound<MotionParamsOf<typeof CondEmptyOrMappedComponent.Out>, PlainParams>>;
      type CondEmptyInExact = AssertTrue<IsEqual<MotionParamsOf<typeof CondEmptyOrMappedComponent.In>, PlainParams>>;
      const condSharedEndpoints =
        Math.random() > 0.5
          ? ([{ from: 'from' as const, to: 'to' as const }] as const)
          : ([{ from: 'from' as const, in: 'present' as const, to: 'to' as const }] as const);
      const CondSharedComponent = createPresenceComponent(stubMotion as PresenceMotionFn<ThreePoseParams>, {
        poseProps: condSharedEndpoints,
      });
      type CondSharedInSound = AssertTrue<IsSound<MotionParamsOf<typeof CondSharedComponent.In>, ThreePoseParams>>;
      type CondSharedOutSound = AssertTrue<IsSound<MotionParamsOf<typeof CondSharedComponent.Out>, ThreePoseParams>>;
      type CondSharedInOmitsShared = AssertTrue<
        IsEqual<keyof MotionParamsOf<typeof CondSharedComponent.In>, 'from' | 'present' | 'alt' | 'duration'>
      >;
      type CondSharedOutOmitsShared = AssertTrue<
        IsEqual<
          keyof MotionParamsOf<typeof CondSharedComponent.Out>,
          'present' | 'to' | 'alt' | 'duration' | 'exitDuration'
        >
      >;
      expect(WidenedComponent).toBeDefined();
      expect(CondEmptyOrMappedComponent).toBeDefined();
      expect(CondSharedComponent).toBeDefined();

      // 17. Edge cases: root presence controls, key/ref/replayKey, unique symbol, numeric string + numeric index
      // signature, template-shadowed exit*
      type ReservedKeyParams = {
        from?: number;
        to?: number;
        key?: number;
        ref?: number;
        __source?: number;
        __self?: number;
        visible?: boolean;
        appear?: boolean;
        onExit?: boolean;
      };
      createPresenceComponent(stubMotion as PresenceMotionFn<ReservedKeyParams>, {
        poseProps: [
          // @ts-expect-error key is reserved by React elements
          { from: 'key', to: 'to' },
        ],
      });
      createPresenceComponent(stubMotion as PresenceMotionFn<ReservedKeyParams>, {
        poseProps: [
          // @ts-expect-error ref is reserved by React elements across React 16-18
          { from: 'ref', to: 'to' },
        ],
      });
      createPresenceComponent(stubMotion as PresenceMotionFn<ReservedKeyParams>, {
        poseProps: [
          // @ts-expect-error __source is stripped by React.createElement
          { from: '__source', to: 'to' },
        ],
      });
      createPresenceComponent(stubMotion as PresenceMotionFn<ReservedKeyParams>, {
        poseProps: [
          // @ts-expect-error __self is stripped by React.createElement
          { from: '__self', to: 'to' },
        ],
      });
      createPresenceComponent(stubMotion as PresenceMotionFn<ReservedKeyParams>, {
        poseProps: [
          // @ts-expect-error visible is consumed by the root presence component
          { from: 'visible', to: 'to' },
        ],
      });
      createPresenceComponent(stubMotion as PresenceMotionFn<ReservedKeyParams>, {
        poseProps: [
          // @ts-expect-error appear is consumed by the root presence component
          { from: 'appear', to: 'to' },
        ],
      });
      createPresenceComponent(stubMotion as PresenceMotionFn<ReservedKeyParams>, {
        poseProps: [
          // @ts-expect-error onExit is consumed by the root presence component
          { from: 'onExit', to: 'to' },
        ],
      });
      type ReplayKeyParams = { from?: number; to?: number; replayKey?: number };
      createPresenceComponent(stubMotion as PresenceMotionFn<ReplayKeyParams>, {
        poseProps: [
          // @ts-expect-error replayKey is reserved by createMotionComponent
          { from: 'replayKey', to: 'to' },
        ],
      });
      const symPose = Symbol('symPose');
      type SymbolPoseParams = { [symPose]?: number; to?: number };
      createPresenceComponent(stubMotion as PresenceMotionFn<SymbolPoseParams>, {
        poseProps: [
          // @ts-expect-error symbol keys are excluded from poseProps
          { from: symPose, to: 'to' },
        ],
      });
      type NumericIndexedParams = { '0'?: number; '1'?: number; Infinity?: number; '01'?: number } & {
        [index: number]: number;
      };
      createPresenceComponent(stubMotion as PresenceMotionFn<NumericIndexedParams>, {
        poseProps: [
          // @ts-expect-error numeric string keys shadowed by a numeric index signature cannot be mapped
          { from: '0', to: '1' },
        ],
      });
      createPresenceComponent(stubMotion as PresenceMotionFn<NumericIndexedParams>, {
        poseProps: [
          // @ts-expect-error 'Infinity' is covered by [index: number] in TypeScript and cannot be mapped
          { from: 'Infinity', to: '01' },
        ],
      });
      type NonCanonicalNumericIndexedParams = { '01'?: number; to?: number } & { [index: number]: number };
      const NonCanonicalNumericComp = createPresenceComponent(
        stubMotion as PresenceMotionFn<NonCanonicalNumericIndexedParams>,
        {
          poseProps: [{ from: '01', to: 'to' }],
        },
      );
      type NonCanonicalNumericInSound = AssertTrue<
        IsSound<MotionParamsOf<typeof NonCanonicalNumericComp.In>, NonCanonicalNumericIndexedParams>
      >;
      type NonCanonicalNumericOutSound = AssertTrue<
        IsSound<MotionParamsOf<typeof NonCanonicalNumericComp.Out>, NonCanonicalNumericIndexedParams>
      >;
      type TemplateShadowedExitParams = {
        from?: number;
        to?: number;
        duration?: number;
        [key: `exitDura${string}`]: number;
      };
      createPresenceComponent(stubMotion as PresenceMotionFn<TemplateShadowedExitParams>, {
        poseProps: [
          // @ts-expect-error template index signature shadowing exitDuration blocks non-empty poseProps
          { from: 'from', to: 'to' },
        ],
      });
      const TemplateShadowedEmpty = createPresenceComponent(
        stubMotion as PresenceMotionFn<TemplateShadowedExitParams>,
        {
          poseProps: [],
        },
      );
      type TemplateShadowedEmptyInSound = AssertTrue<
        IsSound<MotionParamsOf<typeof TemplateShadowedEmpty.In>, TemplateShadowedExitParams>
      >;
      type TemplateShadowedEmptyOutSound = AssertTrue<
        IsSound<MotionParamsOf<typeof TemplateShadowedEmpty.Out>, TemplateShadowedExitParams>
      >;
      expect(NonCanonicalNumericComp).toBeDefined();
      expect(TemplateShadowedEmpty).toBeDefined();

      // 18. Untagged union and missing-source .Out timing forging via spreads
      type UntaggedUnionMissingExit = { label: string } | { duration: number; exitDuration: number; precision: number };
      createPresenceComponent(stubMotion as PresenceMotionFn<UntaggedUnionMissingExit>, {
        // @ts-expect-error duration on branch 2 can mix onto branch 1 in untagged unions and forge exitDuration
        poseProps: [],
      });
      type UntaggedUnionIncompatibleExit =
        | { label: string; exitDuration?: string }
        | { duration: number; exitDuration?: number };
      createPresenceComponent(stubMotion as PresenceMotionFn<UntaggedUnionIncompatibleExit>, {
        // @ts-expect-error duration: number on branch 2 can mix onto branch 1's exitDuration?: string
        poseProps: [],
      });
      type MissingSourceTimingUnion =
        | { label: string; exitDuration?: number }
        | { ticks: number; duration: number; exitDuration?: number };
      createPresenceComponent(stubMotion as PresenceMotionFn<MissingSourceTimingUnion>, {
        // @ts-expect-error branch 1 declares exitDuration without duration, so a duration spread could forge it
        poseProps: [],
      });

      // 19. Absent/optional options, mutable arrays, `any` entries, and `never` PoseProps
      const exactTuple = [{ from: 'from' as const, to: 'to' as const }] as const;
      // @ts-expect-error non-empty explicit PoseProps requires passing options
      createPresenceComponent<PlainParams, typeof exactTuple>(stubMotion);
      createPresenceComponent(
        stubMotion as PresenceMotionFn<PlainParams>,
        // @ts-expect-error conditional options | undefined cannot narrow directional types with a non-empty tuple
        Math.random() > 0.5 ? { poseProps: exactTuple } : undefined,
      );
      const mutableMappings = [{ from: 'from', to: 'to' } as const];
      const MaybeMutableComp = createPresenceComponent(
        stubMotion as PresenceMotionFn<PlainParams>,
        Math.random() > 0.5 ? { poseProps: mutableMappings } : undefined,
      );
      type MaybeMutableInExact = AssertTrue<IsEqual<MotionParamsOf<typeof MaybeMutableComp.In>, PlainParams>>;
      type MaybeMutableOutExact = AssertTrue<IsEqual<MotionParamsOf<typeof MaybeMutableComp.Out>, PlainParams>>;
      const maybeWidenedOptions: PresenceComponentOptions<PlainParams> | undefined =
        Math.random() > 0.5 ? { poseProps: [{ from: 'from', to: 'to' }] } : undefined;
      const MaybeWidenedComp = createPresenceComponent(
        stubMotion as PresenceMotionFn<PlainParams>,
        maybeWidenedOptions,
      );
      type MaybeWidenedInExact = AssertTrue<IsEqual<MotionParamsOf<typeof MaybeWidenedComp.In>, PlainParams>>;
      type MaybeWidenedOutExact = AssertTrue<IsEqual<MotionParamsOf<typeof MaybeWidenedComp.Out>, PlainParams>>;
      const NeverPoseComp = createPresenceComponent<PlainParams, never>(stubMotion);
      type NeverPoseInExact = AssertTrue<IsEqual<MotionParamsOf<typeof NeverPoseComp.In>, PlainParams>>;
      type NeverPoseOutExact = AssertTrue<IsEqual<MotionParamsOf<typeof NeverPoseComp.Out>, PlainParams>>;
      createPresenceComponent(stubMotion as PresenceMotionFn<PlainParams>, {
        poseProps: [
          // @ts-expect-error an `any` tuple entry cannot fabricate directional omissions
          JSON.parse('[]'),
        ],
      });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const uncheckedAnyTail: any[] = [];
      createPresenceComponent(stubMotion as PresenceMotionFn<PlainParams>, {
        // @ts-expect-error an `any[]` variadic segment cannot bypass validation
        poseProps: [{ from: 'from', to: 'to' }, ...uncheckedAnyTail],
      });
      createPresenceComponent(stubMotion as PresenceMotionFn<PlainParams>, {
        // @ts-expect-error an `any[]` variadic segment inside a coupled group cannot bypass validation
        poseProps: [[{ from: 'from', to: 'to', neutral: 0 }, ...uncheckedAnyTail]],
      });
      const prePoppedTuple: [{ readonly from: 'from'; readonly to: 'to' }] = [{ from: 'from', to: 'to' }];
      const MutableTupleComp = createPresenceComponent(stubMotion as PresenceMotionFn<PlainParams>, {
        poseProps: prePoppedTuple,
      });
      type MutableTupleInExact = AssertTrue<IsEqual<MotionParamsOf<typeof MutableTupleComp.In>, PlainParams>>;
      type MutableTupleOutExact = AssertTrue<IsEqual<MotionParamsOf<typeof MutableTupleComp.Out>, PlainParams>>;
      const prePoppedGroup: [{ readonly from: 'from'; readonly to: 'to'; readonly neutral: number }] = [
        { from: 'from', to: 'to', neutral: 0 },
      ];
      const MutableGroupComp = createPresenceComponent(stubMotion as PresenceMotionFn<PlainParams>, {
        poseProps: [prePoppedGroup],
      });
      type MutableGroupInExact = AssertTrue<IsEqual<MotionParamsOf<typeof MutableGroupComp.In>, PlainParams>>;
      type MutableGroupOutExact = AssertTrue<IsEqual<MotionParamsOf<typeof MutableGroupComp.Out>, PlainParams>>;
      expect(MaybeMutableComp).toBeDefined();
      expect(MaybeWidenedComp).toBeDefined();
      expect(NeverPoseComp).toBeDefined();
      expect(MutableTupleComp).toBeDefined();
      expect(MutableGroupComp).toBeDefined();

      // 20. Conditional items inside a tuple and variadic prefix/suffix coupled and top-level tuples
      const itemA = { from: 'from' as const, to: 'to' as const };
      const itemB = { from: 'from' as const, to: 'alt' as const };
      const CondItemInTupleComp = createPresenceComponent(stubMotion as PresenceMotionFn<ThreePoseParams>, {
        poseProps: [Math.random() > 0.5 ? itemA : itemB],
      });
      type CondItemInSound = AssertTrue<IsSound<MotionParamsOf<typeof CondItemInTupleComp.In>, ThreePoseParams>>;
      type CondItemOutSound = AssertTrue<IsSound<MotionParamsOf<typeof CondItemInTupleComp.Out>, ThreePoseParams>>;
      type CondItemInExact = AssertTrue<
        IsEqual<keyof MotionParamsOf<typeof CondItemInTupleComp.In>, 'from' | 'present' | 'to' | 'alt' | 'duration'>
      >;
      type CondItemOutExact = AssertTrue<
        IsEqual<
          keyof MotionParamsOf<typeof CondItemInTupleComp.Out>,
          'present' | 'to' | 'alt' | 'duration' | 'exitDuration'
        >
      >;
      const coupledTail: ReadonlyArray<{ readonly from: 'present'; readonly to: 'alt'; readonly neutral: number }> = [];
      const VariadicCoupledComp = createPresenceComponent(stubMotion as PresenceMotionFn<ThreePoseParams>, {
        poseProps: [[{ from: 'from', to: 'to', neutral: 0 }, ...coupledTail]],
      });
      type VariadicCoupledInSound = AssertTrue<IsSound<MotionParamsOf<typeof VariadicCoupledComp.In>, ThreePoseParams>>;
      type VariadicCoupledOutSound = AssertTrue<
        IsSound<MotionParamsOf<typeof VariadicCoupledComp.Out>, ThreePoseParams>
      >;
      type VariadicCoupledInExact = AssertTrue<
        IsEqual<keyof MotionParamsOf<typeof VariadicCoupledComp.In>, 'from' | 'present' | 'alt' | 'duration'>
      >;
      type VariadicCoupledOutExact = AssertTrue<
        IsEqual<
          keyof MotionParamsOf<typeof VariadicCoupledComp.Out>,
          'present' | 'to' | 'alt' | 'duration' | 'exitDuration'
        >
      >;
      const VariadicSuffixCoupledComp = createPresenceComponent(stubMotion as PresenceMotionFn<ThreePoseParams>, {
        poseProps: [[...coupledTail, { from: 'from', to: 'to', neutral: 0 }]],
      });
      type VariadicSuffixCoupledInExact = AssertTrue<
        IsEqual<keyof MotionParamsOf<typeof VariadicSuffixCoupledComp.In>, 'from' | 'present' | 'alt' | 'duration'>
      >;
      type VariadicSuffixCoupledOutExact = AssertTrue<
        IsEqual<
          keyof MotionParamsOf<typeof VariadicSuffixCoupledComp.Out>,
          'present' | 'to' | 'alt' | 'duration' | 'exitDuration'
        >
      >;
      const topTail: ReadonlyArray<typeof itemB> = [];
      const VariadicTopComp = createPresenceComponent(stubMotion as PresenceMotionFn<ThreePoseParams>, {
        poseProps: [itemA, ...topTail],
      });
      type VariadicTopInExact = AssertTrue<
        IsEqual<keyof MotionParamsOf<typeof VariadicTopComp.In>, 'from' | 'present' | 'alt' | 'duration'>
      >;
      type VariadicTopOutExact = AssertTrue<
        IsEqual<
          keyof MotionParamsOf<typeof VariadicTopComp.Out>,
          'present' | 'to' | 'alt' | 'duration' | 'exitDuration'
        >
      >;
      const VariadicSuffixTopComp = createPresenceComponent(stubMotion as PresenceMotionFn<ThreePoseParams>, {
        poseProps: [...topTail, itemA] as const,
      });
      type VariadicSuffixTopInExact = AssertTrue<
        IsEqual<keyof MotionParamsOf<typeof VariadicSuffixTopComp.In>, 'from' | 'present' | 'alt' | 'duration'>
      >;
      type VariadicSuffixTopOutExact = AssertTrue<
        IsEqual<
          keyof MotionParamsOf<typeof VariadicSuffixTopComp.Out>,
          'present' | 'to' | 'alt' | 'duration' | 'exitDuration'
        >
      >;
      expect(CondItemInTupleComp).toBeDefined();
      expect(VariadicCoupledComp).toBeDefined();
      expect(VariadicSuffixCoupledComp).toBeDefined();
      expect(VariadicTopComp).toBeDefined();
      expect(VariadicSuffixTopComp).toBeDefined();

      // 21. Mutating caller poseProps (outer array, coupled group, or item object) after createPresenceComponent
      // cannot alter runtime stripping or variant metadata.
      let receivedAfterMutate: Record<string, unknown> | undefined;
      const mutateMotion: PresenceMotionFn<PlainParams> = params => {
        receivedAfterMutate = params as Record<string, unknown>;
        return {
          enter: { ...options, keyframes: enterKeyframes },
          exit: { ...options, keyframes: exitKeyframes },
        };
      };
      const mutableItem = { from: 'from' as const, to: 'to' as const };
      const mutableTuple: [typeof mutableItem] = [mutableItem];
      const MutableBase = createPresenceComponent(mutateMotion, { poseProps: mutableTuple });
      (mutableTuple as unknown[]).pop();
      (mutableItem as { to: string }).to = 'from';
      const MutableVariant = createPresenceComponentVariant(MutableBase, {});
      const MutableVariantIn = MutableVariant.In as React.ComponentType<
        Record<string, unknown> & { children: React.ReactElement }
      >;
      const { unmount: unmountMutated } = render(
        <MutableVariantIn from={0} to={99} exitDuration="oops">
          <ElementMock />
        </MutableVariantIn>,
      );
      expect(receivedAfterMutate).toEqual(expect.objectContaining({ from: 0 }));
      expect(Object.prototype.hasOwnProperty.call(receivedAfterMutate, 'to')).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(receivedAfterMutate, 'exitDuration')).toBe(false);
      unmountMutated();

      // Prototype getters on pose mapping objects are snapshotted explicitly rather than dropped by object spread.
      class GetterPoseMapping {
        public get from(): 'from' {
          return 'from';
        }
        public get in(): 'present' {
          return 'present';
        }
        public get to(): 'to' {
          return 'to';
        }
        public get neutral(): number {
          return 0;
        }
      }
      type GetterParams = {
        from?: number;
        present?: number;
        to?: number;
        altFrom?: number;
        altTo?: number;
        duration?: number;
        exitDuration?: number;
      };
      let receivedFromGetter: Record<string, unknown> | undefined;
      const getterMotion: PresenceMotionFn<GetterParams> = params => {
        receivedFromGetter = params as Record<string, unknown>;
        return {
          enter: { ...options, keyframes: enterKeyframes },
          exit: { ...options, keyframes: exitKeyframes },
        };
      };
      const GetterComp = createPresenceComponent(getterMotion, {
        poseProps: [[new GetterPoseMapping(), { from: 'altFrom', to: 'altTo', neutral: 1 }]],
      });
      const GetterCompIn = GetterComp.In as React.ComponentType<
        Record<string, unknown> & { children: React.ReactElement }
      >;
      const { unmount: unmountGetter } = render(
        <GetterCompIn from={5} present={9} to={99} exitDuration={123}>
          <ElementMock />
        </GetterCompIn>,
      );
      expect(receivedFromGetter).toEqual(expect.objectContaining({ from: 5, altFrom: 1 }));
      expect(Object.prototype.hasOwnProperty.call(receivedFromGetter, 'present')).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(receivedFromGetter, 'to')).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(receivedFromGetter, 'exitDuration')).toBe(false);
      unmountGetter();

      const soundProofs: [
        PlainInSound,
        PlainOutSound,
        OptionalUnionInSound,
        OptionalUnionOutSound,
        RequiredInOneBranchInSound,
        RequiredInOneBranchOutSound,
        AbsentInOneBranchInSound,
        AbsentInOneBranchOutSound,
        RequiredUndefinedInSound,
        RequiredUndefinedOutSound,
        RequiredAnyExitEmptyInSound,
        DiscriminatedPoseInSound,
        DiscriminatedPoseOutSound,
        BranchOnlyInSound,
        BranchOnlyOutSound,
        BranchRequiredExitInSound,
        BranchRequiredExitOutSound,
        TaggedTimingEmptyInSound,
        TaggedTimingEmptyOutSound,
        TaggedTimingMappedInSound,
        TaggedTimingMappedOutSound,
        IndexedInSound,
        IndexedOutSound,
        ExplicitPlainInSound,
        ExplicitPlainOutSound,
        ExplicitPlainInExact,
        ExplicitPlainOutExact,
        ExplicitEmptyInSound,
        ExplicitEmptyOutSound,
        ExplicitEmptyInExact,
        ExplicitEmptyOutExact,
        WidenedInSound,
        WidenedOutSound,
        WidenedInExact,
        CondEmptyInSound,
        CondEmptyOutSound,
        CondEmptyInExact,
        CondSharedInSound,
        CondSharedOutSound,
        CondSharedInOmitsShared,
        CondSharedOutOmitsShared,
        NonCanonicalNumericInSound,
        NonCanonicalNumericOutSound,
        TemplateShadowedEmptyInSound,
        TemplateShadowedEmptyOutSound,
        MaybeMutableInExact,
        MaybeMutableOutExact,
        MaybeWidenedInExact,
        MaybeWidenedOutExact,
        NeverPoseInExact,
        NeverPoseOutExact,
        MutableTupleInExact,
        MutableTupleOutExact,
        MutableGroupInExact,
        MutableGroupOutExact,
        CondItemInSound,
        CondItemOutSound,
        CondItemInExact,
        CondItemOutExact,
        VariadicCoupledInSound,
        VariadicCoupledOutSound,
        VariadicCoupledInExact,
        VariadicCoupledOutExact,
        VariadicSuffixCoupledInExact,
        VariadicSuffixCoupledOutExact,
        VariadicTopInExact,
        VariadicTopOutExact,
        VariadicSuffixTopInExact,
        VariadicSuffixTopOutExact,
      ] = [
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
      ];
      expect(soundProofs.every(Boolean)).toBe(true);
    });

    it('satisfies the exhaustive .Out timing precedence law across all 48 combinations per key, variants, and .In', () => {
      type TimingParams = {
        from?: number;
        present?: number;
        to?: number;
        duration?: number;
        exitDuration?: number;
        easing?: string;
        exitEasing?: string;
        delay?: number;
        exitDelay?: number;
      };

      const timingSpecs = [
        {
          srcKey: 'duration' as const,
          exitKey: 'exitDuration' as const,
          callerVal: 200,
          callerExitVal: 150,
          variantVal: 300,
          variantExitVal: 250,
        },
        {
          srcKey: 'easing' as const,
          exitKey: 'exitEasing' as const,
          callerVal: 'linear',
          callerExitVal: 'ease-in',
          variantVal: 'ease-out',
          variantExitVal: 'ease',
        },
        {
          srcKey: 'delay' as const,
          exitKey: 'exitDelay' as const,
          callerVal: 20,
          callerExitVal: 15,
          variantVal: 30,
          variantExitVal: 25,
        },
      ];

      const optionsModes: ReadonlyArray<{
        label: string;
        optIn: boolean;
        options?: PresenceComponentOptions<TimingParams>;
      }> = [
        { label: 'omitted', optIn: false },
        { label: 'empty poseProps', optIn: true, options: { poseProps: [] } },
        {
          label: 'non-empty poseProps',
          optIn: true,
          options: { poseProps: [{ from: 'from', in: 'present', to: 'to' }] },
        },
      ];

      const { ElementMock } = createElementMock();

      for (const spec of timingSpecs) {
        for (const mode of optionsModes) {
          for (const hasVariantX of [false, true]) {
            for (const hasVariantExitX of [false, true]) {
              let received: Partial<TimingParams> | undefined;
              const motionFn: PresenceMotionFn<TimingParams> = params => {
                received = params;
                return {
                  enter: { ...options, keyframes: enterKeyframes },
                  exit: { ...options, keyframes: exitKeyframes },
                };
              };

              const Base = mode.options
                ? createPresenceComponent(motionFn, mode.options)
                : createPresenceComponent(motionFn);

              const variantDefaults: Partial<TimingParams> = {};
              if (hasVariantX) {
                (variantDefaults as Record<string, unknown>)[spec.srcKey] = spec.variantVal;
              }
              if (hasVariantExitX) {
                (variantDefaults as Record<string, unknown>)[spec.exitKey] = spec.variantExitVal;
              }

              const SingleVariant = createPresenceComponentVariant(Base, variantDefaults);
              const NestedVariant = createPresenceComponentVariant(SingleVariant, { present: 0.9 });

              for (const hasCallerX of [false, true]) {
                for (const hasCallerExitX of [false, true]) {
                  const callerProps: Record<string, unknown> = {};
                  if (hasCallerX) {
                    callerProps[spec.srcKey] = spec.callerVal;
                  }
                  if (hasCallerExitX) {
                    callerProps[spec.exitKey] = spec.callerExitVal;
                  }

                  const expectOwnX = hasCallerX || hasVariantX;
                  const expectOwnOutExitX = mode.optIn
                    ? hasCallerExitX || hasCallerX || hasVariantExitX
                    : hasCallerExitX || hasVariantExitX;
                  const expectedX = hasCallerX ? spec.callerVal : hasVariantX ? spec.variantVal : undefined;
                  const expectedOutExitX = mode.optIn
                    ? hasCallerExitX
                      ? spec.callerExitVal
                      : hasCallerX
                      ? spec.callerVal
                      : hasVariantExitX
                      ? spec.variantExitVal
                      : undefined
                    : hasCallerExitX
                    ? spec.callerExitVal
                    : hasVariantExitX
                    ? spec.variantExitVal
                    : undefined;

                  for (const Comp of [SingleVariant, NestedVariant]) {
                    received = undefined;
                    const OutComp = Comp.Out as React.ComponentType<
                      Record<string, unknown> & { children: React.ReactElement }
                    >;
                    const { unmount } = render(
                      <OutComp {...callerProps}>
                        <ElementMock />
                      </OutComp>,
                    );
                    expect(received).toBeDefined();
                    expect(Object.prototype.hasOwnProperty.call(received, spec.srcKey)).toBe(expectOwnX);
                    expect(Object.prototype.hasOwnProperty.call(received, spec.exitKey)).toBe(expectOwnOutExitX);
                    expect(received?.[spec.srcKey]).toBe(expectedX);
                    expect(received?.[spec.exitKey]).toBe(expectedOutExitX);
                    unmount();
                  }

                  // .In never forwards ordinary timing props onto exit*; on non-empty poseProps it also strips caller
                  // exit* props (matching compile-time omission) while preserving variant exit* defaults.
                  const inStripsCallerExit = mode.label === 'non-empty poseProps';
                  const effectiveCallerExitX = hasCallerExitX && !inStripsCallerExit;
                  const expectOwnInExitX = effectiveCallerExitX || hasVariantExitX;
                  const expectedInExitX = effectiveCallerExitX
                    ? spec.callerExitVal
                    : hasVariantExitX
                    ? spec.variantExitVal
                    : undefined;
                  received = undefined;
                  const InComp = NestedVariant.In as React.ComponentType<
                    Record<string, unknown> & { children: React.ReactElement }
                  >;
                  const { unmount } = render(
                    <InComp {...callerProps}>
                      <ElementMock />
                    </InComp>,
                  );
                  expect(received).toBeDefined();
                  expect(Object.prototype.hasOwnProperty.call(received, spec.srcKey)).toBe(expectOwnX);
                  expect(Object.prototype.hasOwnProperty.call(received, spec.exitKey)).toBe(expectOwnInExitX);
                  expect(received?.[spec.srcKey]).toBe(expectedX);
                  expect(received?.[spec.exitKey]).toBe(expectedInExitX);
                  unmount();
                }
              }
            }
          }
        }
      }

      // Edge cases: 0 counts as defined, explicit undefined on exitX falls back to caller X, and inputs are not mutated.
      let receivedEdge: Partial<TimingParams> | undefined;
      const edgeMotion: PresenceMotionFn<TimingParams> = params => {
        receivedEdge = params;
        return {
          enter: { ...options, keyframes: enterKeyframes },
          exit: { ...options, keyframes: exitKeyframes },
        };
      };
      const EdgeBase = createPresenceComponent(edgeMotion, { poseProps: [] });
      const EdgeVariant = createPresenceComponentVariant(EdgeBase, {
        duration: 300,
        exitDuration: 250,
        delay: 30,
        exitDelay: 25,
      });

      const { unmount: u1 } = render(
        <EdgeVariant.Out duration={0} delay={0}>
          <ElementMock />
        </EdgeVariant.Out>,
      );
      expect(receivedEdge?.duration).toBe(0);
      expect(receivedEdge?.exitDuration).toBe(0);
      expect(receivedEdge?.delay).toBe(0);
      expect(receivedEdge?.exitDelay).toBe(0);
      u1();

      const { unmount: u2 } = render(
        <EdgeVariant.Out duration={200} exitDuration={0} delay={20} exitDelay={0}>
          <ElementMock />
        </EdgeVariant.Out>,
      );
      expect(receivedEdge?.exitDuration).toBe(0);
      expect(receivedEdge?.exitDelay).toBe(0);
      u2();

      const { unmount: u3 } = render(
        <EdgeVariant.Out duration={200} exitDuration={undefined}>
          <ElementMock />
        </EdgeVariant.Out>,
      );
      expect(receivedEdge?.exitDuration).toBe(200);
      u3();

      // Explicit own `undefined` preserves JS spread precedence on variants (overriding variant defaults unless .Out
      // copies a defined ordinary timing prop onto `exit*`).
      const { unmount: u4 } = render(
        <EdgeVariant.Out duration={undefined}>
          <ElementMock />
        </EdgeVariant.Out>,
      );
      expect(receivedEdge?.duration).toBeUndefined();
      expect(receivedEdge?.exitDuration).toBe(250);
      u4();

      const { unmount: u5 } = render(
        <EdgeVariant.Out exitDuration={undefined}>
          <ElementMock />
        </EdgeVariant.Out>,
      );
      expect(receivedEdge?.duration).toBe(300);
      expect(receivedEdge?.exitDuration).toBeUndefined();
      expect(Object.prototype.hasOwnProperty.call(receivedEdge, 'exitDuration')).toBe(true);
      u5();

      // Pure helpers return new objects without mutating caller inputs, and ignore inherited prototype properties.
      const timingInput = { duration: 120, delay: 0 };
      const timingOutput = applyOutTimingDefaults(timingInput);
      expect(timingOutput).not.toBe(timingInput);
      expect(timingInput).toEqual({ duration: 120, delay: 0 });
      expect(timingOutput).toEqual({ duration: 120, exitDuration: 120, delay: 0, exitDelay: 0 });

      const poseInput = { fromX: '16px' };
      const poseOutput = applyCoupledPoseNeutrals(poseInput, [
        [
          { from: 'fromX', in: 'inX', to: 'toX', neutral: '0px' },
          { from: 'fromY', in: 'inY', to: 'toY', neutral: '0px' },
        ],
      ]);
      expect(poseOutput).not.toBe(poseInput);
      expect(poseInput).toEqual({ fromX: '16px' });
      expect(poseOutput).toEqual({ fromX: '16px', fromY: '0px' });

      const inheritedOutput = applyCoupledPoseNeutrals({}, [
        [
          { from: 'constructor', to: 'toString', neutral: '0px' },
          { from: 'fromY', to: 'toY', neutral: '0px' },
        ],
      ]);
      expect(Object.prototype.hasOwnProperty.call(inheritedOutput, 'fromY')).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(inheritedOutput, 'toY')).toBe(false);
    });
  });

  describe('appear', () => {
    it('by default on initial mount applies styles immediately', () => {
      const onMotionFinish = jest.fn();
      const TestPresence = createPresenceComponent(motion);
      const { animateMock, ElementMock, finishMock } = createElementMock();

      render(
        <TestPresence onMotionFinish={onMotionFinish} visible>
          <ElementMock />
        </TestPresence>,
      );

      // Should be called with "enter" keyframes
      expect(animateMock).toHaveBeenCalledTimes(1);
      expect(animateMock).toHaveBeenCalledWith(enterKeyframes, options);

      expect(finishMock).toHaveBeenCalledTimes(1);
      expect(onMotionFinish).toHaveBeenCalledTimes(0);
    });

    it('runs animation on mount when is "true"', async () => {
      const onMotionFinish = jest.fn();
      const TestPresence = createPresenceComponent(motion);
      const { animateMock, ElementMock, finishMock } = createElementMock();

      render(
        <TestPresence appear onMotionFinish={onMotionFinish} visible>
          <ElementMock />
        </TestPresence>,
      );

      expect(animateMock).toHaveBeenCalledTimes(1);
      expect(animateMock).toHaveBeenCalledWith(enterKeyframes, options);

      await act(async () => {
        await new Promise<void>(process.nextTick);
      });

      expect(finishMock).toHaveBeenCalledTimes(0);
      expect(onMotionFinish).toHaveBeenCalledTimes(1);
    });

    it('animates when is "true" (without .persist())', () => {
      // @ts-expect-error mock
      delete window.Animation.prototype.persist;
      const TestPresence = createPresenceComponent(motion);
      const { animateMock, ElementMock } = createElementMock();

      render(
        <TestPresence appear visible>
          <ElementMock />
        </TestPresence>,
      );

      expect(animateMock).toHaveBeenCalledWith(enterKeyframes, {
        ...options,
        duration: 500,
      });
    });

    describe('MotionBehaviourProvider', () => {
      it('finishes motion when wrapped in context with "skip" behaviour, but executes callbacks', async () => {
        const onMotionStart = jest.fn();
        const onMotionFinish = jest.fn();

        const TestPresence = createPresenceComponent(motion);
        const { finishMock, ElementMock } = createElementMock();

        const { queryByText } = render(
          <TestPresence appear onMotionStart={onMotionStart} onMotionFinish={onMotionFinish} visible>
            <ElementMock />
          </TestPresence>,
          { wrapper: ({ children }) => <MotionBehaviourProvider value="skip">{children}</MotionBehaviourProvider> },
        );

        await act(async () => {
          await new Promise<void>(process.nextTick);
        });

        expect(queryByText('ElementMock')).toBeTruthy();
        expect(finishMock).toHaveBeenCalledTimes(1);
        expect(onMotionStart).toHaveBeenCalledTimes(1);
        expect(onMotionFinish).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('onMotionStart', () => {
    describe('exit', () => {
      it('is not called on first render', () => {
        const onMotionStart = jest.fn();
        const TestPresence = createPresenceComponent(motion);
        const { ElementMock } = createElementMock();

        render(
          <TestPresence onMotionStart={onMotionStart}>
            <ElementMock />
          </TestPresence>,
        );

        expect(onMotionStart).toHaveBeenCalledTimes(0);
      });

      it('is called when visible becomes false', () => {
        const onMotionStart = jest.fn();
        const TestPresence = createPresenceComponent(motion);
        const { ElementMock } = createElementMock();

        const { rerender } = render(
          <TestPresence onMotionStart={onMotionStart} appear visible>
            <ElementMock />
          </TestPresence>,
        );

        expect(onMotionStart).toHaveBeenCalledTimes(1);
        expect(onMotionStart).toHaveBeenNthCalledWith(1, null, { direction: 'enter' });

        // ---

        rerender(
          <TestPresence onMotionStart={onMotionStart} appear visible={false}>
            <ElementMock />
          </TestPresence>,
        );

        expect(onMotionStart).toHaveBeenCalledTimes(2);
        expect(onMotionStart).toHaveBeenNthCalledWith(2, null, { direction: 'exit' });
      });
    });

    describe('enter', () => {
      it('is not called on first render without appear', () => {
        const onMotionStart = jest.fn();
        const TestPresence = createPresenceComponent(motion);
        const { ElementMock } = createElementMock();

        render(
          <TestPresence onMotionStart={onMotionStart} visible>
            <ElementMock />
          </TestPresence>,
        );

        expect(onMotionStart).toHaveBeenCalledTimes(0);
      });

      it('is called on first render with appear', () => {
        const onMotionStart = jest.fn();
        const TestPresence = createPresenceComponent(motion);
        const { ElementMock } = createElementMock();

        render(
          <TestPresence onMotionStart={onMotionStart} visible appear>
            <ElementMock />
          </TestPresence>,
        );

        expect(onMotionStart).toHaveBeenCalledTimes(1);
        expect(onMotionStart).toHaveBeenCalledWith(null, { direction: 'enter' });
      });

      it('is called when visible becomes true', () => {
        const onMotionStart = jest.fn();
        const TestPresence = createPresenceComponent(motion);
        const { ElementMock } = createElementMock();

        const { rerender } = render(
          <TestPresence onMotionStart={onMotionStart} visible={false}>
            <ElementMock />
          </TestPresence>,
        );
        expect(onMotionStart).toHaveBeenCalledTimes(0);

        // ---

        rerender(
          <TestPresence onMotionStart={onMotionStart} visible>
            <ElementMock />
          </TestPresence>,
        );

        expect(onMotionStart).toHaveBeenCalledTimes(1);
        expect(onMotionStart).toHaveBeenNthCalledWith(1, null, { direction: 'enter' });
      });
    });
  });

  describe('onMotionFinish', () => {
    it('is not called on first render', () => {
      const onMotionFinish = jest.fn();
      const TestPresence = createPresenceComponent(motion);
      const { ElementMock } = createElementMock();

      render(
        <TestPresence onMotionFinish={onMotionFinish}>
          <ElementMock />
        </TestPresence>,
      );

      expect(onMotionFinish).toHaveBeenCalledTimes(0);
    });

    it('calls "onMotionFinish" when animation finishes', async () => {
      const onMotionFinish = jest.fn();
      const TestPresence = createPresenceComponent(motion);
      const { ElementMock } = createElementMock();

      const { rerender } = render(
        <TestPresence onMotionFinish={onMotionFinish} visible>
          <ElementMock />
        </TestPresence>,
      );

      await act(async () => {
        rerender(
          <TestPresence onMotionFinish={onMotionFinish} visible={false}>
            <ElementMock />
          </TestPresence>,
        );
      });

      expect(onMotionFinish).toHaveBeenCalledTimes(1);
      expect(onMotionFinish).toHaveBeenCalledWith(null, { direction: 'exit' });
    });
  });

  describe('visible', () => {
    it('animates when state changes', async () => {
      const onMotionFinish = jest.fn();
      const onRender = jest.fn();

      const TestPresence = createPresenceComponent(motion);
      const { animateMock, ElementMock, finishMock } = createElementMock();

      const { rerender } = render(
        <TestPresence onMotionFinish={onMotionFinish} visible>
          <ElementMock onRender={onRender} />
        </TestPresence>,
      );

      expect(animateMock).toHaveBeenCalledTimes(1);
      expect(animateMock).toHaveBeenCalledWith(enterKeyframes, options);
      expect(finishMock).toHaveBeenCalledTimes(1);

      expect(onMotionFinish).toHaveBeenCalledTimes(0);
      expect(onRender).toHaveBeenCalledTimes(1);

      // ---

      jest.clearAllMocks();

      rerender(
        <TestPresence onMotionFinish={onMotionFinish} visible={false}>
          <ElementMock onRender={onRender} />
        </TestPresence>,
      );

      expect(animateMock).toHaveBeenCalledTimes(1);
      expect(animateMock).toHaveBeenCalledWith(exitKeyframes, options);
      expect(finishMock).not.toHaveBeenCalled();

      await act(async () => {
        await new Promise<void>(process.nextTick);
      });

      expect(onMotionFinish).toHaveBeenCalledTimes(1);
      expect(onRender).toHaveBeenCalledTimes(1);
    });

    it('calls ".finish()" on first mount when "visible" is "false"', () => {
      const TestPresence = createPresenceComponent(motion);
      const { animateMock, ElementMock, finishMock } = createElementMock();

      render(
        <TestPresence visible={false}>
          <ElementMock />
        </TestPresence>,
      );

      expect(animateMock).toHaveBeenCalledTimes(1);
      expect(animateMock).toHaveBeenCalledWith(exitKeyframes, options);
      expect(finishMock).toHaveBeenCalled();
    });
  });

  describe('unmountOnExit', () => {
    it('unmounted when "visible" is "false"', () => {
      const TestPresence = createPresenceComponent(motion);
      const { queryByText } = render(
        <TestPresence visible={false} unmountOnExit>
          <div>ElementMock</div>
        </TestPresence>,
      );

      expect(queryByText('ElementMock')).toBe(null);
    });

    it('unmounts when state changes', async () => {
      const onMotionFinish = jest.fn();
      const onRender = jest.fn();

      const TestPresence = createPresenceComponent(motion);
      const { animateMock, finishMock, ElementMock } = createElementMock();

      const { rerender, queryByText } = render(
        <TestPresence onMotionFinish={onMotionFinish} visible unmountOnExit>
          <ElementMock onRender={onRender} />
        </TestPresence>,
      );

      expect(queryByText('ElementMock')).toBeTruthy();

      expect(animateMock).toHaveBeenCalledTimes(1);
      expect(animateMock).toHaveBeenCalledWith(enterKeyframes, options);
      expect(finishMock).toHaveBeenCalledTimes(1);

      expect(onMotionFinish).toHaveBeenCalledTimes(0);
      expect(onRender).toHaveBeenCalledTimes(1);

      // ---

      jest.clearAllMocks();

      await act(async () => {
        rerender(
          <TestPresence onMotionFinish={onMotionFinish} visible={false} unmountOnExit>
            <ElementMock onRender={onRender} />
          </TestPresence>,
        );
      });

      expect(queryByText('ElementMock')).toBe(null);

      expect(animateMock).toHaveBeenCalledTimes(1);
      expect(animateMock).toHaveBeenCalledWith(exitKeyframes, options);
      expect(finishMock).toHaveBeenCalledTimes(0);

      expect(onMotionFinish).toHaveBeenCalledTimes(1);
      expect(onRender).toHaveBeenCalledTimes(1);
    });

    it('mounts when state changes', () => {
      const TestPresence = createPresenceComponent(motion);
      const onRender = jest.fn();
      const { animateMock, ElementMock } = createElementMock();

      const { rerender, queryByText } = render(
        <TestPresence visible={false} unmountOnExit>
          <ElementMock onRender={onRender} />
        </TestPresence>,
      );

      expect(queryByText('ElementMock')).toBe(null);
      expect(animateMock).not.toHaveBeenCalled();
      expect(onRender).toHaveBeenCalledTimes(0);

      // ---

      jest.clearAllMocks();
      rerender(
        <TestPresence visible unmountOnExit>
          <ElementMock onRender={onRender} />
        </TestPresence>,
      );

      expect(queryByText('ElementMock')).toBeTruthy();
      expect(animateMock).toHaveBeenCalledWith(enterKeyframes, options);
      expect(onRender).toHaveBeenCalledTimes(1);
    });
  });

  describe('definitions', () => {
    it('supports functions as motion definitions', () => {
      const fnMotion = jest.fn().mockImplementation(() => motion);

      const TestPresence = createPresenceComponent(fnMotion);
      const { animateMock, ElementMock } = createElementMock();

      const { rerender } = render(
        <TestPresence visible>
          <ElementMock />
        </TestPresence>,
      );

      expect(animateMock).toHaveBeenCalledTimes(1);
      expect(animateMock).toHaveBeenCalledWith(enterKeyframes, options);

      // Is called to apply initial styles
      expect(fnMotion).toHaveBeenCalledTimes(1);

      // ---

      jest.clearAllMocks();

      rerender(
        <TestPresence visible={false}>
          <ElementMock />
        </TestPresence>,
      );

      expect(fnMotion).toHaveBeenCalledTimes(1);
      expect(fnMotion).toHaveBeenCalledWith({ element: { animate: animateMock } /* mock of html element */ });

      expect(animateMock).toHaveBeenCalledTimes(1);
      expect(animateMock).toHaveBeenCalledWith(exitKeyframes, options);
    });
  });

  describe('.In static method', () => {
    it('references the enter motion object', () => {
      const TestPresence = createPresenceComponent(motion);
      const { animateMock, ElementMock } = createElementMock();

      render(
        <TestPresence.In>
          <ElementMock />
        </TestPresence.In>,
      );

      expect(animateMock).toHaveBeenCalledWith(enterKeyframes, options);
    });

    it('references the enter motion function', () => {
      const fnMotion = jest.fn().mockImplementation(() => motion);
      const TestPresence = createPresenceComponent(fnMotion);
      const { animateMock, ElementMock } = createElementMock();

      render(
        <TestPresence.In>
          <ElementMock />
        </TestPresence.In>,
      );

      expect(fnMotion).toHaveBeenCalledTimes(1);
      expect(fnMotion).toHaveBeenCalledWith({ element: { animate: animateMock } /* mock of html element */ });

      expect(animateMock).toHaveBeenCalledTimes(1);
      expect(animateMock).toHaveBeenCalledWith(enterKeyframes, options);
    });
  });

  describe('.Out static method', () => {
    it('references the exit motion object', () => {
      const TestPresence = createPresenceComponent(motion);
      const { animateMock, ElementMock } = createElementMock();

      render(
        <TestPresence.Out>
          <ElementMock />
        </TestPresence.Out>,
      );

      expect(animateMock).toHaveBeenCalledWith(exitKeyframes, options);
    });

    it('references the exit motion function', () => {
      const fnMotion = jest.fn().mockImplementation(() => motion);
      const TestPresence = createPresenceComponent(fnMotion);
      const { animateMock, ElementMock } = createElementMock();

      render(
        <TestPresence.Out>
          <ElementMock />
        </TestPresence.Out>,
      );

      expect(fnMotion).toHaveBeenCalledTimes(1);
      expect(fnMotion).toHaveBeenCalledWith({ element: { animate: animateMock } /* mock of html element */ });

      expect(animateMock).toHaveBeenCalledTimes(1);
      expect(animateMock).toHaveBeenCalledWith(exitKeyframes, options);
    });
  });
});

describe('PresenceGroupChildContext', () => {
  it('calls "onExit" when "visible" changes to "false"', async () => {
    const onExit = jest.fn();
    const TestPresence = createPresenceComponent(motion);
    const { ElementMock } = createElementMock();

    const Wrapper: React.FC<{ children: React.ReactNode; visible: boolean }> = ({ children, visible }) => (
      <PresenceGroupChildContext.Provider value={{ appear: false, onExit, visible, unmountOnExit: true }}>
        {children}
      </PresenceGroupChildContext.Provider>
    );

    const { queryByText, rerender } = render(
      <Wrapper visible>
        <TestPresence>
          <ElementMock />
        </TestPresence>
      </Wrapper>,
    );

    expect(queryByText('ElementMock')).toBeTruthy();
    expect(onExit).toHaveBeenCalledTimes(0);

    // ---

    await act(async () => {
      rerender(
        <Wrapper visible={false}>
          <TestPresence>
            <ElementMock />
          </TestPresence>
        </Wrapper>,
      );
    });

    expect(queryByText('ElementMock')).toBe(null);
    expect(onExit).toHaveBeenCalledTimes(1);
  });
});
