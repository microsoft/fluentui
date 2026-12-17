import * as React from 'react';
import { render } from '@testing-library/react';
import { MotionBehaviourProvider, createPresenceComponentVariant, motionTokens } from '@fluentui/react-motion';
import { fadeIn, fadeOut } from '../atoms/fade-atom';
import { scale, scaleIn, scaleOut } from '../atoms/scale-atom';
import { slideIn, slideOut } from '../atoms/slide-atom';
import { hold, layer, sequence, stagger } from './choreography';
import { createChoreographyComponent, createChoreographyPresenceComponent } from './createChoreographyComponent';
import { createSequenceComponent } from './createSequenceComponent';
import { createStaggerComponent, createStaggerPresenceComponent } from './createStaggerComponent';
import type { CreateChoreographyPresenceOptions } from './types';

type MockAnimation = {
  persist: jest.Mock;
  cancel: jest.Mock;
  finish: jest.Mock;
  play: jest.Mock;
  pause: jest.Mock;
  playbackRate: number;
  onfinish: null | (() => void);
  oncancel: null | (() => void);
};

function flushMicrotasks(): Promise<void> {
  return new Promise<void>(resolve => {
    setTimeout(resolve, 0);
  });
}

function installMockAnimate(): {
  animateSpy: jest.Mock;
  animations: MockAnimation[];
  cleanup: () => void;
} {
  const animations: MockAnimation[] = [];
  const animateSpy = jest.fn();
  animateSpy.mockImplementation(() => {
    const animation: MockAnimation = {
      persist: jest.fn(),
      cancel: jest.fn(),
      finish: jest.fn(),
      play: jest.fn(),
      pause: jest.fn(),
      playbackRate: 1,
      onfinish: null,
      oncancel: null,
    };
    animations.push(animation);
    return animation;
  });

  const original = Element.prototype.animate;
  Object.defineProperty(Element.prototype, 'animate', {
    configurable: true,
    writable: true,
    value: animateSpy,
  });

  return {
    animateSpy,
    animations,
    cleanup: () => {
      if (original === undefined) {
        delete (Element.prototype as unknown as Record<string, unknown>).animate;
      } else {
        Object.defineProperty(Element.prototype, 'animate', {
          configurable: true,
          writable: true,
          value: original,
        });
      }
    },
  };
}

describe('choreography and stagger component factories', () => {
  let mockAnimate: ReturnType<typeof installMockAnimate>;

  beforeEach(() => {
    mockAnimate = installMockAnimate();
  });

  afterEach(() => {
    mockAnimate.cleanup();
  });

  describe('createChoreographyComponent', () => {
    it('animates heterogeneous non-sibling targets with additive delays and fires onMotionFinish once', async () => {
      const CardEntrance = createChoreographyComponent(
        stagger(
          [
            layer('[data-part="media"]', scaleIn({ from: 0.95, duration: 250 })),
            layer('[data-part="title"]', fadeIn({ duration: 200 })),
            layer('[data-part="actions"]', slideIn({ from: { y: '12px' }, duration: 200 }), { delay: 20 }),
          ],
          { startInterval: 60 },
        ),
      );

      const onMotionFinish = jest.fn();

      const { container } = render(
        <CardEntrance onMotionFinish={onMotionFinish}>
          <div>
            <div data-part="media" />
            <section>
              <h2 data-part="title">Title</h2>
              <div data-part="actions">Actions</div>
            </section>
          </div>
        </CardEntrance>,
      );

      const media = container.querySelector('[data-part="media"]');
      const title = container.querySelector('[data-part="title"]');
      const actions = container.querySelector('[data-part="actions"]');

      expect(mockAnimate.animateSpy).toHaveBeenCalledTimes(3);
      expect(mockAnimate.animateSpy.mock.instances).toEqual([media, title, actions]);
      expect(mockAnimate.animateSpy.mock.calls.map(call => call[1].delay)).toEqual([0, 60, 140]);

      mockAnimate.animations[0].onfinish?.();
      mockAnimate.animations[1].onfinish?.();
      await flushMicrotasks();
      expect(onMotionFinish).not.toHaveBeenCalled();

      mockAnimate.animations[2].onfinish?.();
      await flushMicrotasks();
      expect(onMotionFinish).toHaveBeenCalledTimes(1);
    });

    it('replays all targeted animations when replayKey changes without remounting', () => {
      const Wave = createChoreographyComponent(
        stagger([layer(':scope > *', fadeIn({ duration: 150 }))], { startInterval: 40 }),
      );

      const { rerender, getByTestId } = render(
        <Wave replayKey={0}>
          <div data-testid="root">
            <div>1</div>
            <div>2</div>
          </div>
        </Wave>,
      );

      const rootBefore = getByTestId('root');
      expect(mockAnimate.animations).toHaveLength(2);

      rerender(
        <Wave replayKey={1}>
          <div data-testid="root">
            <div>1</div>
            <div>2</div>
          </div>
        </Wave>,
      );

      expect(getByTestId('root')).toBe(rootBefore);
      expect(mockAnimate.animations[0].cancel).toHaveBeenCalledTimes(1);
      expect(mockAnimate.animations[0].play).toHaveBeenCalledTimes(1);
      expect(mockAnimate.animations[1].cancel).toHaveBeenCalledTimes(1);
      expect(mockAnimate.animations[1].play).toHaveBeenCalledTimes(1);
    });
  });

  describe('createChoreographyPresenceComponent', () => {
    it('coordinates root container and staggered descendants across enter and exit', () => {
      const ExpandableCard = createChoreographyPresenceComponent({
        enter: [
          { keyframes: [{ maxHeight: '0px' }, { maxHeight: '200px' }], duration: 300 },
          stagger([layer('[data-stagger-item]', slideIn({ from: { y: '16px' }, duration: 200 }), { delay: 100 })], {
            startInterval: 50,
          }),
        ],
        exit: [
          stagger([layer('[data-stagger-item]', slideOut({ to: { y: '16px' }, duration: 200 }))], {
            startInterval: 50,
            order: 'reverse',
          }),
          { keyframes: [{ maxHeight: '200px' }, { maxHeight: '0px' }], duration: 300, delay: 100 },
        ],
      });

      const { container, rerender } = render(
        <ExpandableCard visible appear>
          <div data-testid="panel">
            <div data-stagger-item>A</div>
            <div data-stagger-item>B</div>
          </div>
        </ExpandableCard>,
      );

      const panel = container.querySelector('[data-testid="panel"]');
      const items = Array.from(container.querySelectorAll('[data-stagger-item]'));

      // Enter: root panel (delay undefined), item A (100ms), item B (150ms)
      expect(mockAnimate.animateSpy).toHaveBeenCalledTimes(3);
      expect(mockAnimate.animateSpy.mock.instances).toEqual([panel, items[0], items[1]]);
      expect(mockAnimate.animateSpy.mock.calls.map(call => call[1].delay)).toEqual([undefined, 100, 150]);

      mockAnimate.animateSpy.mockClear();

      rerender(
        <ExpandableCard visible={false} appear>
          <div data-testid="panel">
            <div data-stagger-item>A</div>
            <div data-stagger-item>B</div>
          </div>
        </ExpandableCard>,
      );

      // Exit: item B (0ms, reversed), item A (50ms, reversed), root panel (100ms)
      expect(mockAnimate.animateSpy).toHaveBeenCalledTimes(3);
      expect(mockAnimate.animateSpy.mock.instances).toEqual([items[1], items[0], panel]);
      expect(mockAnimate.animateSpy.mock.calls.map(call => call[1].delay)).toEqual([0, 50, 100]);
    });

    it('forwards mapInParams and mapOutParams for directional .In and .Out endpoints without explicit type args', () => {
      type CardScaleParams = {
        fromScale?: number;
        inScale?: number;
        toScale?: number;
        duration?: number;
        exitDuration?: number;
      };
      type CardScaleInParams = {
        fromScale?: number;
        duration?: number;
      };
      type CardScaleOutParams = {
        toScale?: number;
        duration?: number;
      };

      const CardScale = createChoreographyPresenceComponent(
        ({
          fromScale = 0.9,
          inScale = 1,
          toScale = fromScale,
          duration = 200,
          exitDuration = duration,
        }: { element: HTMLElement } & CardScaleParams) => ({
          enter: layer('[data-part="card"]', scale({ from: fromScale, to: inScale, duration })),
          exit: layer('[data-part="card"]', scale({ from: inScale, to: toScale, duration: exitDuration })),
        }),
        {
          mapInParams: ({ fromScale, duration }: CardScaleInParams): CardScaleParams => ({
            fromScale,
            duration,
          }),
          mapOutParams: ({ toScale, duration }: CardScaleOutParams): CardScaleParams => ({
            toScale,
            exitDuration: duration,
          }),
        },
      );

      render(
        <CardScale.In fromScale={0.8} duration={250}>
          <div>
            <div data-part="card" />
          </div>
        </CardScale.In>,
      );

      expect(mockAnimate.animateSpy).toHaveBeenCalledTimes(1);
      expect(mockAnimate.animateSpy.mock.calls[0][0]).toEqual([{ scale: 0.8 }, { scale: 1 }]);
      expect(mockAnimate.animateSpy.mock.calls[0][1].duration).toBe(250);

      mockAnimate.animateSpy.mockClear();

      render(
        <CardScale.Out toScale={0.75} duration={180}>
          <div>
            <div data-part="card" />
          </div>
        </CardScale.Out>,
      );

      expect(mockAnimate.animateSpy).toHaveBeenCalledTimes(1);
      expect(mockAnimate.animateSpy.mock.calls[0][0]).toEqual([{ scale: 1 }, { scale: 0.75 }]);
      expect(mockAnimate.animateSpy.mock.calls[0][1].duration).toBe(180);

      const CardScaleVariant = createPresenceComponentVariant(CardScale, {
        inScale: 1.05,
        toScale: 0.6,
        exitDuration: 140,
      });

      mockAnimate.animateSpy.mockClear();

      render(
        <CardScaleVariant.Out>
          <div>
            <div data-part="card" />
          </div>
        </CardScaleVariant.Out>,
      );

      expect(mockAnimate.animateSpy).toHaveBeenCalledTimes(1);
      expect(mockAnimate.animateSpy.mock.calls[0][0]).toEqual([{ scale: 1.05 }, { scale: 0.6 }]);
      expect(mockAnimate.animateSpy.mock.calls[0][1].duration).toBe(140);

      const typeChecks = [
        // @ts-expect-error -- directional .In rejects toScale
        <CardScale.In key="in-to" toScale={0.7}>
          <div />
        </CardScale.In>,
        // @ts-expect-error -- directional .In rejects inScale
        <CardScale.In key="in-in" inScale={1}>
          <div />
        </CardScale.In>,
        // @ts-expect-error -- directional .In rejects exitDuration
        <CardScale.In key="in-exit" exitDuration={100}>
          <div />
        </CardScale.In>,
        // @ts-expect-error -- directional .Out rejects fromScale
        <CardScale.Out key="out-from" fromScale={0.8}>
          <div />
        </CardScale.Out>,
        // @ts-expect-error -- directional .Out rejects inScale
        <CardScale.Out key="out-in" inScale={1}>
          <div />
        </CardScale.Out>,
      ];
      expect(typeChecks).toHaveLength(5);
    });

    it('enforces finite active duration on presence edges while allowing zero-duration loops and empty targets', () => {
      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
      try {
        const InfiniteEnter = createChoreographyPresenceComponent({
          enter: { keyframes: [{ opacity: 0 }, { opacity: 1 }], duration: 200, iterations: Infinity },
          exit: fadeOut({ duration: 150 }),
        });

        expect(() =>
          render(
            <InfiniteEnter visible>
              <div />
            </InfiniteEnter>,
          ),
        ).toThrow(RangeError);

        expect(() =>
          render(
            <MotionBehaviourProvider value="skip">
              <InfiniteEnter visible appear>
                <div />
              </InfiniteEnter>
            </MotionBehaviourProvider>,
          ),
        ).toThrow(RangeError);

        const InfiniteExit = createChoreographyPresenceComponent({
          enter: fadeIn({ duration: 150 }),
          exit: { keyframes: [{ opacity: 1 }, { opacity: 0 }], duration: 200, iterations: Infinity },
        });

        expect(() =>
          render(
            <InfiniteExit visible unmountOnExit>
              <div />
            </InfiniteExit>,
          ),
        ).toThrow(RangeError);

        const InfiniteReducedExit = createChoreographyPresenceComponent({
          enter: fadeIn({ duration: 150 }),
          exit: {
            keyframes: [{ opacity: 1 }, { opacity: 0 }],
            duration: 200,
            reducedMotion: { duration: 100, iterations: Infinity },
          },
        });

        expect(() =>
          render(
            <InfiniteReducedExit visible>
              <div />
            </InfiniteReducedExit>,
          ),
        ).toThrow(RangeError);
      } finally {
        consoleErrorSpy.mockRestore();
      }

      // Zero-duration infinite iterations have active span 0 and are finite
      const ZeroInfinite = createChoreographyPresenceComponent({
        enter: { keyframes: [{ opacity: 0 }, { opacity: 1 }], duration: 0, iterations: Infinity },
        exit: fadeOut({ duration: 150 }),
      });

      expect(() =>
        render(
          <ZeroInfinite visible>
            <div />
          </ZeroInfinite>,
        ),
      ).not.toThrow();

      // A missing selector resolves zero atoms, so no infinite animation is emitted
      const MissingTargetInfinite = createChoreographyPresenceComponent({
        enter: layer('[data-missing]', {
          keyframes: [{ opacity: 0 }, { opacity: 1 }],
          duration: 200,
          iterations: Infinity,
        }),
        exit: fadeOut({ duration: 150 }),
      });

      expect(() =>
        render(
          <MissingTargetInfinite visible>
            <div />
          </MissingTargetInfinite>,
        ),
      ).not.toThrow();
    });
  });

  describe('createStaggerComponent and createStaggerPresenceComponent', () => {
    it('staggers direct children with configurable startInterval, order, and per-item callbacks', () => {
      const PerItemStagger = createStaggerComponent<{ duration?: number }>(
        ({ index, duration = motionTokens.durationNormal }) =>
          slideIn({ from: { y: `${(index + 1) * 10}px` }, duration }),
      );

      const { container } = render(
        <PerItemStagger startInterval={75} duration={250}>
          <div>
            <div>One</div>
            <div>Two</div>
            <div>Three</div>
          </div>
        </PerItemStagger>,
      );

      const children = Array.from(container.firstElementChild!.children);
      expect(mockAnimate.animateSpy).toHaveBeenCalledTimes(3);
      expect(mockAnimate.animateSpy.mock.instances).toEqual(children);
      expect(
        mockAnimate.animateSpy.mock.calls.map(call => [call[0][0].translate, call[1].delay, call[1].duration]),
      ).toEqual([
        ['0px 10px', 0, 250],
        ['0px 20px', 75, 250],
        ['0px 30px', 150, 250],
      ]);
    });

    it('supports enter/exit startInterval and order symmetry, plus .In and .Out directional variants', () => {
      const StaggeredFade = createStaggerPresenceComponent(
        {
          enter: fadeIn({ duration: 200 }),
          exit: fadeOut({ duration: 150 }),
        },
        { defaultStartInterval: 50, defaultExitOrder: 'reverse' },
      );

      const { rerender } = render(
        <StaggeredFade visible appear>
          <div>
            <div>A</div>
            <div>B</div>
            <div>C</div>
          </div>
        </StaggeredFade>,
      );

      // Enter uses default forward order: 0, 50, 100
      expect(mockAnimate.animateSpy.mock.calls.map(call => call[1].delay)).toEqual([0, 50, 100]);

      mockAnimate.animateSpy.mockClear();

      rerender(
        <StaggeredFade visible={false} appear>
          <div>
            <div>A</div>
            <div>B</div>
            <div>C</div>
          </div>
        </StaggeredFade>,
      );

      // Exit uses defaultExitOrder 'reverse' and emits chronologically: C (0ms), B (50ms), A (100ms)
      expect(mockAnimate.animateSpy.mock.calls.map(call => call[1].delay)).toEqual([0, 50, 100]);

      mockAnimate.animateSpy.mockClear();

      // .Out respects an explicit startInterval and order passed on .Out (including explicit 0)
      render(
        <StaggeredFade.Out startInterval={80} order="forward">
          <div>
            <div>A</div>
            <div>B</div>
          </div>
        </StaggeredFade.Out>,
      );

      expect(mockAnimate.animateSpy.mock.calls.map(call => [call[1].duration, call[1].delay])).toEqual([
        [150, 0],
        [150, 80],
      ]);

      mockAnimate.animateSpy.mockClear();

      render(
        <StaggeredFade.Out startInterval={0}>
          <div>
            <div>A</div>
            <div>B</div>
          </div>
        </StaggeredFade.Out>,
      );

      expect(mockAnimate.animateSpy.mock.calls.map(call => call[1].delay)).toEqual([0, 0]);

      // Variant defaults for exitStartInterval / exitOrder are preserved on .Out when omitted, and overridden when supplied
      const StaggeredFadeVariant = createPresenceComponentVariant(StaggeredFade, {
        startInterval: 100,
        exitStartInterval: 30,
        exitOrder: 'reverse',
      });

      mockAnimate.animateSpy.mockClear();

      const { container: variantDefaultContainer } = render(
        <StaggeredFadeVariant.Out>
          <div>
            <div>A</div>
            <div>B</div>
          </div>
        </StaggeredFadeVariant.Out>,
      );
      const variantDefaultChildren = Array.from(variantDefaultContainer.firstElementChild!.children);
      expect(mockAnimate.animateSpy.mock.instances).toEqual([variantDefaultChildren[1], variantDefaultChildren[0]]);
      expect(mockAnimate.animateSpy.mock.calls.map(call => call[1].delay)).toEqual([0, 30]);

      mockAnimate.animateSpy.mockClear();

      const { container: variantOverrideContainer } = render(
        <StaggeredFadeVariant.Out startInterval={0} order="forward">
          <div>
            <div>A</div>
            <div>B</div>
          </div>
        </StaggeredFadeVariant.Out>,
      );
      const variantOverrideChildren = Array.from(variantOverrideContainer.firstElementChild!.children);
      expect(mockAnimate.animateSpy.mock.instances).toEqual([variantOverrideChildren[0], variantOverrideChildren[1]]);
      expect(mockAnimate.animateSpy.mock.calls.map(call => call[1].delay)).toEqual([0, 0]);

      // Defense in depth: untyped exitStartInterval passed to .In or .Out is stripped
      const UntypedIn = StaggeredFade.In as unknown as React.FC<Record<string, unknown>>;
      const UntypedOut = StaggeredFade.Out as unknown as React.FC<Record<string, unknown>>;

      mockAnimate.animateSpy.mockClear();
      render(
        <UntypedIn exitStartInterval={999}>
          <div>
            <div>A</div>
            <div>B</div>
          </div>
        </UntypedIn>,
      );
      expect(mockAnimate.animateSpy.mock.calls.map(call => call[1].delay)).toEqual([0, 50]);

      mockAnimate.animateSpy.mockClear();
      render(
        <UntypedOut exitStartInterval={999}>
          <div>
            <div>A</div>
            <div>B</div>
          </div>
        </UntypedOut>,
      );
      expect(mockAnimate.animateSpy.mock.calls.map(call => call[1].delay)).toEqual([0, 50]);

      const directionalTypeChecks = [
        // @ts-expect-error -- .In rejects exitStartInterval
        <StaggeredFade.In key="in-exit-interval" exitStartInterval={20}>
          <div />
        </StaggeredFade.In>,
        // @ts-expect-error -- .In rejects exitOrder
        <StaggeredFade.In key="in-exit-order" exitOrder="reverse">
          <div />
        </StaggeredFade.In>,
        // @ts-expect-error -- .Out rejects exitStartInterval
        <StaggeredFade.Out key="out-exit-interval" exitStartInterval={20}>
          <div />
        </StaggeredFade.Out>,
        // @ts-expect-error -- .Out rejects exitOrder
        <StaggeredFade.Out key="out-exit-order" exitOrder="reverse">
          <div />
        </StaggeredFade.Out>,
      ];
      expect(directionalTypeChecks).toHaveLength(4);
    });

    it('infers required custom params without explicit type args and excludes reserved keys', () => {
      const InferredStagger = createStaggerComponent(
        ({ index, distance }: { element: Element; index: number; count: number } & { distance: number }) =>
          slideIn({ from: { y: `${(index + 1) * distance}px` }, duration: 150 }),
      );

      render(
        <InferredStagger distance={12} startInterval={40}>
          <div>
            <div>A</div>
            <div>B</div>
          </div>
        </InferredStagger>,
      );
      expect(mockAnimate.animateSpy.mock.calls.map(call => call[0][0].translate)).toEqual(['0px 12px', '0px 24px']);

      const InferredPresenceStagger = createStaggerPresenceComponent(
        ({ distance }: { element: Element; index: number; count: number } & { distance: number }) => ({
          enter: slideIn({ from: { y: `${distance}px` }, duration: 150 }),
          exit: slideOut({ to: { y: `${distance}px` }, duration: 150 }),
        }),
      );

      mockAnimate.animateSpy.mockClear();
      render(
        <InferredPresenceStagger.Out distance={16} startInterval={25}>
          <div>
            <div>A</div>
            <div>B</div>
          </div>
        </InferredPresenceStagger.Out>,
      );
      expect(mockAnimate.animateSpy.mock.calls.map(call => [call[0][1].translate, call[1].delay])).toEqual([
        ['0px 16px', 0],
        ['0px 16px', 25],
      ]);

      const InferredSequence = createSequenceComponent(
        ({ stepDuration }: { element: HTMLElement } & { stepDuration: number }) => [
          fadeIn({ duration: stepDuration }),
          fadeOut({ duration: stepDuration }),
        ],
      );

      mockAnimate.animateSpy.mockClear();
      render(
        <InferredSequence stepDuration={110} gap={20}>
          <div />
        </InferredSequence>,
      );
      expect(mockAnimate.animateSpy.mock.calls.map(call => [call[1].duration, call[1].delay])).toEqual([
        [110, 0],
        [110, 130],
      ]);

      const inferenceChecks = [
        // @ts-expect-error -- missing required custom prop `distance`
        <InferredStagger key="missing-stagger">
          <div />
        </InferredStagger>,
        // @ts-expect-error -- reserved `index` key is excluded from component props
        <InferredStagger key="reserved-index" distance={10} index={0}>
          <div />
        </InferredStagger>,
        // @ts-expect-error -- reserved `count` key is excluded from component props
        <InferredStagger key="reserved-count" distance={10} count={2}>
          <div />
        </InferredStagger>,
        // @ts-expect-error -- missing required custom prop `distance` on presence stagger
        <InferredPresenceStagger key="missing-presence" visible>
          <div />
        </InferredPresenceStagger>,
        // @ts-expect-error -- missing required custom prop `distance` on presence stagger .Out
        <InferredPresenceStagger.Out key="missing-presence-out">
          <div />
        </InferredPresenceStagger.Out>,
        // @ts-expect-error -- missing required custom prop `stepDuration` on sequence
        <InferredSequence key="missing-seq">
          <div />
        </InferredSequence>,
      ];
      expect(inferenceChecks).toHaveLength(6);

      // Flat callback annotations (including element/index/count without intersection) work cleanly
      const FlatStagger = createStaggerComponent(
        ({ element, index, count, distance }: { element: Element; index: number; count: number; distance: number }) =>
          slideIn({ from: { y: `${(index + count) * distance + element.tagName.length}px` }, duration: 150 }),
      );
      const FlatSequence = createSequenceComponent(
        ({ element, stepDuration }: { element: HTMLElement; stepDuration?: number }) => [
          fadeIn({ duration: stepDuration ?? element.tagName.length * 50 }),
        ],
      );
      const flatElements = [
        <FlatStagger key="flat-stagger" distance={4}>
          <div />
        </FlatStagger>,
        <FlatSequence key="flat-seq">
          <div />
        </FlatSequence>,
        <FlatSequence key="flat-seq-opt" stepDuration={120}>
          <div />
        </FlatSequence>,
      ];
      expect(flatElements).toHaveLength(3);

      // Reserved factory keys are rejected on callbacks (inferred required/optional and explicit type args)
      const reservedKeyChecks = [
        () =>
          createSequenceComponent(
            // @ts-expect-error -- `gap` is consumed by createSequenceComponent and stripped from callback params
            ({ gap }: { gap: number }) => [fadeIn({ duration: gap })],
          ),
        () =>
          createSequenceComponent(
            // @ts-expect-error -- optional `gap` is also rejected on sequence callbacks
            ({ gap = 10 }: { gap?: number }) => [fadeIn({ duration: gap })],
          ),
        () =>
          createSequenceComponent<{ duration?: number; gap?: string }>(
            // @ts-expect-error -- explicit type arg declaring reserved `gap` is rejected
            ({ duration = 100 }) => [fadeIn({ duration })],
          ),
        () =>
          createStaggerComponent(
            // @ts-expect-error -- `startInterval` is consumed by createStaggerComponent and stripped from callback params
            ({ startInterval }: { startInterval: number }) => fadeIn({ duration: startInterval }),
          ),
        () =>
          createStaggerComponent<{ duration?: number; startInterval?: string }>(
            // @ts-expect-error -- explicit type arg declaring reserved `startInterval` is rejected
            ({ duration = 100 }) => fadeIn({ duration }),
          ),
        () =>
          createStaggerPresenceComponent(
            // @ts-expect-error -- `exitOrder` is consumed by createStaggerPresenceComponent and stripped from callback params
            ({ exitOrder }: { exitOrder: 'forward' | 'reverse' }) => ({
              enter: fadeIn({ duration: exitOrder === 'reverse' ? 100 : 200 }),
              exit: fadeOut({ duration: 100 }),
            }),
          ),
        () =>
          createSequenceComponent(
            // @ts-expect-error -- discriminated union branch declaring reserved `gap` is rejected
            (params: { kind: 'a'; gap: number } | { kind: 'b'; duration: number }) => [
              fadeIn({ duration: params.kind === 'a' ? params.gap : params.duration }),
            ],
          ),
        () =>
          createStaggerComponent(
            // @ts-expect-error -- discriminated union branch declaring reserved `startInterval` is rejected
            (params: { kind: 'a'; startInterval: number } | { kind: 'b'; duration: number }) =>
              fadeIn({ duration: params.kind === 'a' ? params.startInterval : params.duration }),
          ),
        () =>
          createStaggerPresenceComponent(
            // @ts-expect-error -- discriminated union branch declaring reserved `exitOrder` is rejected
            (params: { kind: 'a'; exitOrder: 'forward' } | { kind: 'b'; duration: number }) => ({
              enter: fadeIn({ duration: params.kind === 'a' ? 100 : params.duration }),
              exit: fadeOut({ duration: 100 }),
            }),
          ),
        () =>
          createStaggerComponent(
            // @ts-expect-error -- narrower element subtype HTMLInputElement is unsafe when stagger matches arbitrary Elements
            ({ element }: { element: HTMLInputElement }) => {
              element.select();
              return fadeIn({ duration: 100 });
            },
          ),
        () =>
          createSequenceComponent(
            // @ts-expect-error -- narrower element subtype HTMLInputElement is unsafe when sequence passes HTMLElement
            ({ element }: { element: HTMLInputElement }) => {
              element.select();
              return [fadeIn({ duration: 100 })];
            },
          ),
      ];
      expect(reservedKeyChecks).toHaveLength(11);
    });

    it('preserves directional types when createChoreographyPresenceComponent receives a typed options variable', () => {
      type FullParams = { enterDuration?: number; exitDuration?: number };
      type InParams = { duration?: number };
      type OutParams = { duration?: number };

      const savedOptions: CreateChoreographyPresenceOptions<FullParams, InParams, OutParams> = {
        mapInParams: ({ duration }: InParams): FullParams => ({ enterDuration: duration }),
        mapOutParams: ({ duration }: OutParams): FullParams => ({ exitDuration: duration }),
      };

      const SavedPresence = createChoreographyPresenceComponent(
        ({ enterDuration = 150, exitDuration = 200 }: { element: HTMLElement } & FullParams) => ({
          enter: fadeIn({ duration: enterDuration }),
          exit: fadeOut({ duration: exitDuration }),
        }),
        savedOptions,
      );

      mockAnimate.animateSpy.mockClear();
      render(
        <SavedPresence.Out duration={95}>
          <div />
        </SavedPresence.Out>,
      );
      expect(mockAnimate.animateSpy).toHaveBeenCalledTimes(1);
      expect(mockAnimate.animateSpy.mock.calls[0][1].duration).toBe(95);

      const savedTypeChecks = [
        // @ts-expect-error -- SavedPresence.In accepts InParams (`duration`), not FullParams (`exitDuration`)
        <SavedPresence.In key="saved-in-bad" exitDuration={100}>
          <div />
        </SavedPresence.In>,
        // @ts-expect-error -- SavedPresence.Out accepts OutParams (`duration`), not FullParams (`enterDuration`)
        <SavedPresence.Out key="saved-out-bad" enterDuration={100}>
          <div />
        </SavedPresence.Out>,
      ];
      expect(savedTypeChecks).toHaveLength(2);
    });
  });

  describe('createSequenceComponent', () => {
    it('sequences enter -> hold -> exit on a single persistent DOM node with normalized fills', async () => {
      const TitleSequence = createSequenceComponent([
        [fadeIn({ duration: 400 }), slideIn({ from: { y: '-100px' }, duration: 400 })],
        hold(1200),
        [fadeOut({ duration: 400 }), slideOut({ to: { y: '100px' }, duration: 400 })],
      ]);

      const onMotionFinish = jest.fn();
      const { getByTestId, rerender } = render(
        <TitleSequence onMotionFinish={onMotionFinish} replayKey={0}>
          <div data-testid="title">Album A</div>
        </TitleSequence>,
      );

      const titleNode = getByTestId('title');
      expect(mockAnimate.animateSpy).toHaveBeenCalledTimes(4);
      expect(mockAnimate.animateSpy.mock.instances).toEqual([titleNode, titleNode, titleNode, titleNode]);
      expect(mockAnimate.animateSpy.mock.calls.map(call => [call[1].delay, call[1].duration, call[1].fill])).toEqual([
        [0, 400, 'both'],
        [0, 400, 'both'],
        [1600, 400, 'forwards'],
        [1600, 400, 'forwards'],
      ]);

      mockAnimate.animations.forEach(anim => anim.onfinish?.());
      await flushMicrotasks();
      expect(onMotionFinish).toHaveBeenCalledTimes(1);

      // Replaying preserves exact DOM node identity
      rerender(
        <TitleSequence onMotionFinish={onMotionFinish} replayKey={1}>
          <div data-testid="title">Album A</div>
        </TitleSequence>,
      );
      expect(getByTestId('title')).toBe(titleNode);
    });

    it('supports gap prop and composing nested layers and staggers in one scene', () => {
      const AlbumScene = createChoreographyComponent([
        layer('[data-part="title"]', sequence([fadeIn({ duration: 400 }), hold(1200), fadeOut({ duration: 400 })])),
        stagger(
          [
            layer(
              '[data-part="photo"]',
              sequence([scaleIn({ from: 0.5, duration: 200 }), hold(1600), scaleOut({ to: 0.5, duration: 200 })]),
            ),
          ],
          { startInterval: 100 },
        ),
      ]);

      const { container } = render(
        <AlbumScene>
          <div>
            <h2 data-part="title">Album</h2>
            <div>
              <div data-part="photo">1</div>
              <div data-part="photo">2</div>
            </div>
          </div>
        </AlbumScene>,
      );

      const title = container.querySelector('[data-part="title"]');
      const photos = Array.from(container.querySelectorAll('[data-part="photo"]'));

      expect(mockAnimate.animateSpy).toHaveBeenCalledTimes(6);
      expect(mockAnimate.animateSpy.mock.instances).toEqual([title, photos[0], photos[1], title, photos[0], photos[1]]);
      expect(mockAnimate.animateSpy.mock.calls.map(call => [call[1].delay, call[1].fill])).toEqual([
        [0, 'both'],
        [0, 'both'],
        [100, 'both'],
        [1600, 'forwards'],
        [1800, 'forwards'],
        [1900, 'forwards'],
      ]);
    });

    it('passes matched Element (including SVGElement) to stagger item callbacks and preserves numeric factory params', () => {
      const seenTags: string[] = [];
      const SvgStagger = createStaggerComponent<{ duration?: number }>(
        ({ element, index, count, duration = 120 }) => {
          // Verify element is typed as Element (accepts SVGElement without HTMLElement cast)
          const el: Element = element;
          seenTags.push(`${el.tagName.toLowerCase()}:${index}/${count}`);
          return fadeIn({ duration });
        },
        { defaultTarget: 'circle' },
      );

      render(
        <SvgStagger startInterval={40} duration={150}>
          <div>
            <svg>
              <circle r="4" />
              <circle r="4" />
            </svg>
          </div>
        </SvgStagger>,
      );

      expect(seenTags).toEqual(['circle:0/2', 'circle:1/2']);
      expect(mockAnimate.animateSpy.mock.calls.map(call => [call[1].delay, call[1].duration])).toEqual([
        [0, 150],
        [40, 150],
      ]);

      const CustomSeq = createSequenceComponent<{ duration?: number }>(({ duration = 100 }) => [
        fadeIn({ duration }),
        fadeOut({ duration }),
      ]);
      render(
        <CustomSeq gap={50} duration={120}>
          <div />
        </CustomSeq>,
      );
      expect(mockAnimate.animateSpy.mock.calls.slice(-2).map(call => call[1].delay)).toEqual([0, 170]);
    });
  });
});
