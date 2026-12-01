import * as React from 'react';
import * as ReactDOM from 'react-dom';
import { mount } from '@fluentui/scripts-cypress';
import { Provider_unstable as Provider } from '@fluentui/react-shared-contexts';
import type { ForwardRefComponent } from '@fluentui/react-utilities';
import { PositioningConfigurationProvider, usePositioning as useEnginePositioning } from '@fluentui/react-positioning';
import type { Alignment, Position, PositioningImperativeRef } from '@fluentui/react-positioning';
import { usePositioning } from './usePositioning';
import type { UsePositioningOptions } from './types';

/**
 * Without CSS anchor positioning, or with options that need JavaScript, the container is positioned by `usePositioning()`
 * from `@fluentui/react-positioning`. Both must put it at the same place when there is enough room.
 */

interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface Scenario {
  options: UsePositioningOptions;
  /**
   * The direction of the document: CSS resolves logical values with the containing block, and
   * `@fluentui/react-positioning` uses the direction of the Fluent provider
   */
  dir?: 'ltr' | 'rtl';
  /** Renders an arrow, it needs JavaScript */
  arrow?: boolean;
  /** The height of the content of the container */
  height?: number;
  anchor?: Rect;
  /** The value of a `PositioningConfigurationProvider` around the scenario */
  configure?: React.ComponentProps<typeof PositioningConfigurationProvider>['value'];
}

interface Result {
  rect: Rect;
  /** The placement of the last completion */
  placement: string | undefined;
  /** The `data-placement` of the container */
  placementAttribute: string | null;
  anchorName: string;
  arrow: Rect | null;
  maxHeight: string;
}

const POSITIONS: Position[] = ['above', 'below', 'before', 'after'];
const ALIGNMENTS: Alignment[] = ['start', 'center', 'end'];
const ANCHOR = { left: 450, top: 300, width: 100, height: 40 };

let lastPlacement: string | undefined;

const Content: ForwardRefComponent<Scenario> = React.forwardRef(
  ({ options, arrow, height = 100, anchor = ANCHOR }, ref) => {
    const { targetRef, containerRef, arrowRef } = usePositioning({
      ...options,
      onPositioningEnd: event => {
        lastPlacement = event.detail.placement;
      },
    });

    return (
      <div ref={ref} style={{ position: 'absolute', inset: 0 }}>
        <div ref={targetRef} data-testid="anchor" style={{ position: 'absolute', ...anchor }} />
        <div ref={containerRef} data-testid="popup">
          <div style={{ width: 200, height }} />
          {arrow && <div ref={arrowRef} data-testid="arrow" style={{ position: 'absolute', width: 10, height: 10 }} />}
        </div>
      </div>
    );
  },
);

const OptionsUpdate: ForwardRefComponent<{
  next: UsePositioningOptions;
  onPositioningEnd: NonNullable<UsePositioningOptions['onPositioningEnd']>;
}> = React.forwardRef(({ next, onPositioningEnd }, ref) => {
  const [changed, setChanged] = React.useState(false);
  const [completions, setCompletions] = React.useState(0);
  const { targetRef, containerRef } = usePositioning({
    position: 'below',
    align: 'start',
    ...(changed && next),
    onPositioningEnd: event => {
      onPositioningEnd(event);
      setCompletions(value => value + 1);
    },
  });
  return (
    <div ref={ref}>
      <button onClick={() => setChanged(true)}>Change options</button>
      <span data-testid="completions">{completions}</span>
      <div ref={targetRef} data-testid="anchor" style={{ position: 'absolute', ...ANCHOR }} />
      <div ref={containerRef} data-testid="popup" style={{ width: 200, height: 100 }} />
    </div>
  );
});

const Handoff: ForwardRefComponent<{ sizing: 'match' | 'auto' }> = React.forwardRef(({ sizing }, ref) => {
  const [javascript, setJavascript] = React.useState(false);
  const [open, setOpen] = React.useState(true);
  const { targetRef, containerRef } = usePositioning({
    position: 'below',
    align: 'start',
    matchTargetSize: sizing === 'match' ? 'width' : undefined,
    autoSize: sizing === 'auto' && javascript,
    offset: sizing === 'match' && javascript ? () => 0 : 0,
  });
  return (
    <div ref={ref}>
      <button onClick={() => setJavascript(value => !value)}>Switch engine</button>
      <button onClick={() => setOpen(false)}>Remove surface</button>
      <div ref={targetRef} data-testid="anchor" style={{ position: 'absolute', ...ANCHOR }} />
      {open && (
        <div
          ref={containerRef}
          data-testid="popup"
          style={
            sizing === 'auto'
              ? {
                  width: 73,
                  height: 81,
                  maxWidth: 170,
                  maxHeight: 180,
                  boxSizing: 'content-box',
                  overflowX: 'scroll',
                  overflowY: 'hidden',
                  transform: 'scale(1)',
                }
              : undefined
          }
        >
          <div style={{ width: 200, height: 100 }} />
        </div>
      )}
    </div>
  );
});

/** Positions with each of the options in turn, "Next step" moves to the next ones */
const Steps: ForwardRefComponent<{
  steps: UsePositioningOptions[];
  wrapperStyle?: React.CSSProperties;
  popupStyle?: React.CSSProperties;
  anchor?: Rect;
  children?: React.ReactNode;
}> = React.forwardRef(({ steps, wrapperStyle, popupStyle, anchor = ANCHOR, children }, ref) => {
  const [step, setStep] = React.useState(0);
  const { targetRef, containerRef } = usePositioning(steps[step]);
  return (
    <div ref={ref}>
      <button onClick={() => setStep(value => value + 1)}>Next step</button>
      <div style={wrapperStyle} data-testid="wrapper">
        <div ref={targetRef} data-testid="anchor" style={{ position: 'absolute', ...anchor }} />
        <div ref={containerRef} data-testid="popup" style={{ width: 200, height: 100, ...popupStyle }} />
        {children}
      </div>
    </div>
  );
});

/** Two surfaces anchored to one trigger, the second can be removed */
const SharedTrigger: ForwardRefComponent<object> = React.forwardRef((_, ref) => {
  const [second, setSecond] = React.useState(true);
  const first = usePositioning({ position: 'below', align: 'start' });
  const other = usePositioning({ position: 'above', align: 'start', enabled: second });
  const { targetRef: firstTargetRef } = first;
  const { targetRef: otherTargetRef } = other;
  const targetRef = React.useCallback(
    (node: HTMLElement | null) => {
      firstTargetRef(node);
      otherTargetRef(node);
    },
    [firstTargetRef, otherTargetRef],
  );
  return (
    <div ref={ref}>
      <button onClick={() => setSecond(false)}>Remove second</button>
      <div ref={targetRef} data-testid="anchor" style={{ position: 'absolute', ...ANCHOR }} />
      <div ref={first.containerRef} data-testid="popup" style={{ width: 200, height: 100 }} />
      {second && <div ref={other.containerRef} data-testid="second" style={{ width: 200, height: 100 }} />}
    </div>
  );
});

const ScaledTarget: ForwardRefComponent<object> = React.forwardRef((_, ref) => {
  const { targetRef, containerRef } = usePositioning({ position: 'below' });
  return (
    <div ref={ref}>
      <div
        ref={targetRef}
        data-testid="anchor"
        style={{ position: 'absolute', left: 75, top: 10, width: 10, height: 10 }}
      />
      <div ref={containerRef} data-testid="popup" style={{ width: 20, height: 20 }} />
    </div>
  );
});

const nextFrame = () =>
  new Promise<void>(resolve => {
    requestAnimationFrame(() => resolve());
  });

const toRect = (element: Element): Rect => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { left, top, width, height };
};

/**
 * Mounts the scenario with `mount()` from `@fluentui/scripts-cypress`, it works with every React version the package
 * is tested with. `withoutAnchors` makes `CSS.supports()` report no support for CSS anchor positioning.
 */
function render(scenario: Scenario, withoutAnchors: boolean): Cypress.Chainable<Result> {
  const originalSupports = window.CSS.supports;
  const dir = scenario.dir ?? 'ltr';

  return cy
    .then(() => {
      lastPlacement = undefined;
      if (withoutAnchors) {
        window.CSS.supports = () => false;
      }
      document.documentElement.dir = dir;
    })
    .then(() =>
      mount(
        <Provider value={{ dir, targetDocument: document }}>
          {scenario.configure ? (
            <PositioningConfigurationProvider value={scenario.configure}>
              <Content {...scenario} />
            </PositioningConfigurationProvider>
          ) : (
            <Content {...scenario} />
          )}
        </Provider>,
      ),
    )
    .then(async () => {
      try {
        // Rendering, layout effects and position updates
        await nextFrame();
        await nextFrame();
        await nextFrame();

        const popup = document.querySelector('[data-testid="popup"]') as HTMLElement;
        const anchor = document.querySelector('[data-testid="anchor"]') as HTMLElement;
        const arrow = document.querySelector('[data-testid="arrow"]');

        return {
          rect: toRect(popup),
          placement: lastPlacement,
          placementAttribute: popup.getAttribute('data-placement'),
          anchorName: anchor.style.getPropertyValue('anchor-name'),
          arrow: arrow && toRect(arrow),
          maxHeight: popup.style.maxHeight,
        };
      } finally {
        document.documentElement.removeAttribute('dir');
        window.CSS.supports = originalSupports;
      }
    });
}

function compare(scenarios: Array<[string, Scenario]>): Cypress.Chainable<string[]> {
  const mismatches: string[] = [];
  const keys: Array<keyof Rect> = ['left', 'top', 'width', 'height'];

  scenarios.forEach(([name, scenario]) => {
    render(scenario, false).then(css =>
      render(scenario, true).then(js => {
        if (!css.anchorName || js.anchorName) {
          mismatches.push(`${name}: anchor-name is "${css.anchorName}" with CSS and "${js.anchorName}" without`);
        }

        if (keys.some(key => Math.abs(css.rect[key] - js.rect[key]) > 1)) {
          mismatches.push(`${name}\n  css: ${JSON.stringify(css.rect)}\n  js:  ${JSON.stringify(js.rect)}`);
        }
      }),
    );
  });

  return cy.wrap(mismatches);
}

/**
 * Older versions of Chromium (Electron 130) center the container on the anchor in both axes with
 * `place-self: anchor-center`, the CSS path can't be compared with them for centered alignments.
 */
function supportsSafeAnchorCenter(): boolean {
  const probeAnchor = document.createElement('div');
  probeAnchor.style.cssText = 'position:absolute;left:100px;top:20px;width:20px;height:20px;anchor-name:--probe';
  const box = document.createElement('div');
  box.style.cssText =
    'position:fixed;inset:auto;margin:0;width:20px;height:100px;position-anchor:--probe;position-area:block-end;place-self:anchor-center';
  document.body.append(probeAnchor, box);
  const { top } = box.getBoundingClientRect();
  probeAnchor.remove();
  box.remove();

  // Centered on the anchor the box would start at -20px
  return top === 40;
}

/** Renders the trigger and optionally the popup in a shadow root, the trigger in a scroll container */
const ShadowFixture = ({ popupInShadow, scroller }: { popupInShadow: boolean; scroller?: boolean }) => {
  const [shadowRoot, setShadowRoot] = React.useState<ShadowRoot | null>(null);
  const hostRef = React.useCallback((host: HTMLDivElement | null) => {
    if (host) {
      setShadowRoot(host.shadowRoot ?? host.attachShadow({ mode: 'open' }));
    }
  }, []);
  const { targetRef, containerRef } = usePositioning({ position: 'below', align: 'start' });
  const trigger = (
    <div
      ref={targetRef}
      data-testid="anchor"
      style={{ position: 'absolute', left: 50, top: 70, width: 100, height: 40 }}
    />
  );
  const popup = <div ref={containerRef} data-testid="popup" style={{ width: 200, height: 100 }} />;

  return (
    <>
      <div ref={hostRef} data-testid="host" style={{ position: 'absolute', inset: 0 }} />
      {shadowRoot &&
        ReactDOM.createPortal(
          <>
            {scroller ? (
              <div
                data-testid="scroller"
                style={{ position: 'absolute', left: 0, top: 100, width: 300, height: 200, overflow: 'auto' }}
              >
                <div style={{ position: 'relative', height: 1000 }}>{trigger}</div>
              </div>
            ) : (
              trigger
            )}
            {popupInShadow && popup}
          </>,
          shadowRoot as unknown as Element,
        )}
      {!popupInShadow && popup}
    </>
  );
};

describe('usePositioning', () => {
  beforeEach(() => {
    cy.viewport(1000, 700);
    document.body.style.margin = '0';
  });

  [100, { bottom: 100 }].forEach(flipBoundaryPadding => {
    it(`flips in JavaScript with flip boundary padding ${JSON.stringify(flipBoundaryPadding)}`, () => {
      render(
        {
          options: { position: 'below', align: 'start', flipBoundaryPadding },
          anchor: { ...ANCHOR, top: 550 },
        },
        false,
      ).then(result => {
        expect(result.anchorName).to.equal('');
        // The surface fits below in the viewport, but not inside the padded flip boundary.
        expect(result.rect.top).to.equal(450);
      });
    });
  });

  const updates: Array<[UsePositioningOptions, string]> = [
    [{ position: 'above' }, 'top-start'],
    [{ align: 'end' }, 'bottom-end'],
    [{ offset: { mainAxis: 8, crossAxis: 4 } }, 'bottom-start'],
    [{ coverTarget: true }, 'bottom-start'],
  ];
  updates.forEach(([next, placement]) => {
    it(`completes a CSS option rerender once: ${JSON.stringify(next)}`, function () {
      cy.window().then(win => {
        if (!win.CSS.supports('(anchor-name: --a) and (position-area: top)')) {
          this.skip();
        }
      });
      const callback = cy.stub();
      const listener = cy.stub();
      mount(<OptionsUpdate next={next} onPositioningEnd={callback} />);
      cy.get('[data-testid="popup"]').then(async $popup => {
        await nextFrame();
        await nextFrame();
        await nextFrame();
        expect($popup[0].style.getPropertyValue('position-anchor')).not.to.equal('');
        expect(callback).to.have.been.called;
        $popup[0].addEventListener('fui-positioningend', listener);
        callback.resetHistory();
      });
      cy.contains('Change options').click();
      cy.get('[data-testid="popup"]').should(() => {
        expect(callback).to.have.been.calledOnce;
        expect(listener).to.have.been.calledOnce;
      });
      cy.then(async () => {
        await nextFrame();
        await nextFrame();
        expect(callback).to.have.been.calledOnce;
        expect(listener).to.have.been.calledOnce;
        expect(listener.firstCall.args[0].detail.placement).to.equal(placement);
        expect(callback.firstCall.args[0]).to.equal(listener.firstCall.args[0]);
        if (next.offset) {
          const popup = document.querySelector('[data-testid="popup"]')!;
          expect(toRect(popup)).to.deep.equal({ left: 454, top: 348, width: 200, height: 100 });
        }
      });
    });
  });

  it('hands target width from CSS to JavaScript and back at runtime', function () {
    cy.window().then(win => {
      if (!win.CSS.supports('(anchor-name: --a) and (position-area: top)')) {
        this.skip();
      }
    });
    mount(<Handoff sizing="match" />);
    cy.get('[data-testid="popup"]').should($popup => {
      expect($popup[0].style.width).to.equal('anchor-size(width)');
      expect($popup[0].getBoundingClientRect().width).to.equal(ANCHOR.width);
    });
    cy.contains('Switch engine').click();
    cy.get('[data-testid="popup"]').should($popup => {
      expect($popup[0].style.width).to.equal('var(--fui-match-target-size)');
      expect($popup[0].getBoundingClientRect().width).to.equal(ANCHOR.width);
      expect($popup[0].style.getPropertyValue('position-anchor')).to.equal('');
    });
    cy.contains('Switch engine').click();
    cy.get('[data-testid="popup"]').should($popup => {
      expect($popup[0].style.width).to.equal('anchor-size(width)');
      expect($popup[0].style.getPropertyValue('--fui-match-target-size')).to.equal('');
      expect($popup[0].getBoundingClientRect().width).to.equal(ANCHOR.width);
    });
  });

  it('restores consumer size and overflow on JS-to-CSS handoff and surface removal', function () {
    cy.window().then(win => {
      if (!win.CSS.supports('(anchor-name: --a) and (position-area: top)')) {
        this.skip();
      }
    });
    mount(<Handoff sizing="auto" />);
    const properties = [
      'width',
      'height',
      'max-width',
      'max-height',
      'box-sizing',
      'overflow-x',
      'overflow-y',
      'transform',
    ];
    const original = ['73px', '81px', '170px', '180px', 'content-box', 'scroll', 'hidden', 'scale(1)'];
    const assertOriginal = (popup: HTMLElement) =>
      expect(properties.map(property => popup.style.getPropertyValue(property))).to.deep.equal(original);
    cy.contains('Switch engine').click();
    cy.get('[data-testid="popup"]').should($popup => {
      expect($popup[0].style.boxSizing).to.equal('border-box');
      expect($popup[0].hasAttribute('data-popper-placement')).to.equal(true);
    });
    cy.contains('Switch engine').click();
    cy.get('[data-testid="popup"]').should($popup => assertOriginal($popup[0]));
    cy.contains('Switch engine').click();
    cy.get('[data-testid="popup"]')
      .should($popup => expect($popup[0].style.boxSizing).to.equal('border-box'))
      .then($popup => {
        cy.contains('Remove surface').click();
        cy.get('[data-testid="popup"]').should('not.exist');
        cy.then(() => assertOriginal($popup[0]));
      });
  });

  it('puts the container at the same place with CSS anchor positioning and @fluentui/react-positioning', function () {
    // Older browsers (the Electron of Cypress 13) don't support CSS anchor positioning, there is nothing to compare
    if (!window.CSS.supports('(anchor-name: --a) and (position-area: top)')) {
      this.skip();
    }

    const scenarios: Array<[string, Scenario]> = [];
    const alignments = supportsSafeAnchorCenter() ? ALIGNMENTS : ALIGNMENTS.filter(align => align !== 'center');

    for (const position of POSITIONS) {
      for (const align of alignments) {
        scenarios.push([`${position}-${align}`, { options: { position, align } }]);
        scenarios.push([`${position}-${align} with offset`, { options: { position, align, offset: 8 } }]);
        scenarios.push([`${position}-${align} in rtl`, { options: { position, align }, dir: 'rtl' }]);
      }
    }

    scenarios.push(['coverTarget', { options: { position: 'below', align: 'start', coverTarget: true } }]);
    scenarios.push(['strategy: absolute', { options: { position: 'below', align: 'end', strategy: 'absolute' } }]);
    scenarios.push(['align: top', { options: { position: 'after', align: 'top' } }]);
    scenarios.push([
      'fallbackPositions',
      { options: { position: 'before', align: 'end', fallbackPositions: ['after-top'] } },
    ]);

    compare(scenarios).should('deep.equal', []);
  });

  it('aligns as @fluentui/react-positioning when the positioning configuration changes only the position', function () {
    // The configured `before` centers the alignment of the other axis
    if (!window.CSS.supports('(anchor-name: --a) and (position-area: top)') || !supportsSafeAnchorCenter()) {
      this.skip();
    }
    const configure: Scenario['configure'] = ({ options }) => ({ ...options, position: 'before' });
    const scenarios: Array<[string, Scenario]> = [];
    for (const align of [undefined, 'start', 'end'] as const) {
      for (const dir of ['ltr', 'rtl'] as const) {
        scenarios.push([
          `above-${align} to before in ${dir}`,
          { options: { position: 'above', align }, dir, configure },
        ]);
      }
    }

    compare(scenarios).should('deep.equal', []);
  });

  const skipWithoutAnchors = (context: Mocha.Context) =>
    cy.window().then(win => {
      if (!win.CSS.supports('(anchor-name: --a) and (position-area: top)')) {
        context.skip();
      }
    });
  const popup = () => document.querySelector('[data-testid="popup"]') as HTMLElement;
  const anchor = () => document.querySelector('[data-testid="anchor"]') as HTMLElement;
  const expectBelowStart = () => {
    const target = anchor().getBoundingClientRect();
    const { left, top } = popup().getBoundingClientRect();
    expect(left).to.be.closeTo(target.left, 0.5);
    expect(top).to.be.closeTo(target.bottom, 0.5);
  };

  it('releases the surface when CSS positioning is disabled at runtime, and positions it again when enabled', function () {
    skipWithoutAnchors(this);
    const options: UsePositioningOptions = { position: 'below', align: 'start' };
    mount(<Steps steps={[options, { ...options, enabled: false }, options]} />);
    cy.get('[data-testid="popup"]').should(() => expectBelowStart());
    cy.contains('Next step').click();
    cy.get('[data-testid="popup"]').should($popup => {
      const style = $popup[0].style;
      expect(style.position).to.equal('');
      expect(style.getPropertyValue('position-anchor')).to.equal('');
      expect(style.getPropertyValue('position-area')).to.equal('');
      expect(style.getPropertyValue('position-try-fallbacks')).to.equal('');
      expect(getComputedStyle($popup[0]).position).to.equal('static');
      expect($popup[0].hasAttribute('data-placement')).to.equal(false);
      expect(anchor().style.getPropertyValue('anchor-name')).to.equal('');
    });
    cy.contains('Next step').click();
    cy.get('[data-testid="popup"]').should($popup => {
      expect($popup[0].style.getPropertyValue('position-anchor')).not.to.equal('');
      expectBelowStart();
    });
  });

  it('keeps a consumer edit made after a completed JavaScript update on the handoff to CSS', function () {
    skipWithoutAnchors(this);
    const positioningRef = React.createRef<PositioningImperativeRef>();
    const options: UsePositioningOptions = { position: 'below', align: 'start', positioningRef };
    mount(<Steps steps={[{ ...options, offset: () => 0 }, options]} popupStyle={{ height: 73 }} />);
    cy.get('[data-testid="popup"]')
      .should($popup => expect($popup[0].hasAttribute('data-popper-placement')).to.equal(true))
      .then(
        $popup =>
          new Promise<void>(resolve => {
            $popup[0].addEventListener('fui-positioningend', () => resolve(), { once: true });
            $popup[0].style.height = '123px';
            positioningRef.current!.updatePosition();
          }),
      );
    cy.contains('Next step').click();
    cy.get('[data-testid="popup"]').should($popup => {
      expect($popup[0].style.getPropertyValue('position-anchor')).not.to.equal('');
      expect($popup[0].style.height).to.equal('123px');
      expect($popup[0].getBoundingClientRect().height).to.equal(123);
    });
  });

  it('positions with strategy: absolute in an offset containing block with CSS, JavaScript and back', function () {
    skipWithoutAnchors(this);
    const options: UsePositioningOptions = { position: 'below', align: 'start', strategy: 'absolute' };
    const wrapperStyle: React.CSSProperties = { position: 'relative', left: 37, top: 23, height: 600 };
    mount(<Steps steps={[options, { ...options, offset: () => 0 }, options]} wrapperStyle={wrapperStyle} />);
    const assertAbsolute = (css: boolean) =>
      cy.get('[data-testid="popup"]').should($popup => {
        expect($popup[0].style.getPropertyValue('position-anchor') !== '').to.equal(css);
        expect($popup[0].style.position).to.equal('absolute');
        expect($popup[0].offsetParent).to.equal(document.querySelector('[data-testid="wrapper"]'));
        expectBelowStart();
      });
    assertAbsolute(true);
    cy.contains('Next step').click();
    assertAbsolute(false);
    cy.contains('Next step').click();
    assertAbsolute(true);
  });

  it('reports the same placement with a cross axis offset with CSS and JavaScript', function () {
    skipWithoutAnchors(this);
    const scenario: Scenario = {
      options: { position: 'below', align: 'start', offset: { mainAxis: 8, crossAxis: 4 } },
    };
    render(scenario, false).then(css =>
      render(scenario, true).then(js => {
        expect(css.anchorName).not.to.equal('');
        expect(js.anchorName).to.equal('');
        expect(css.rect).to.deep.equal(js.rect);
        expect(css.placement).to.equal('bottom-start');
        expect(js.placement).to.equal('bottom-start');
        expect(css.placementAttribute).to.equal('below-start');
        expect(js.placementAttribute).to.equal('below-start');
      }),
    );
  });

  it('reports the same physical placement for a covered target in RTL with CSS and JavaScript', function () {
    skipWithoutAnchors(this);
    const scenario: Scenario = { options: { position: 'before', align: 'start', coverTarget: true }, dir: 'rtl' };
    render(scenario, false).then(css =>
      render(scenario, true).then(js => {
        expect(css.anchorName).not.to.equal('');
        expect(js.anchorName).to.equal('');
        expect(css.placement).to.equal('right-start');
        expect(js.placement).to.equal('right-start');
        expect(css.placementAttribute).to.equal('after-top');
        expect(js.placementAttribute).to.equal('after-top');
      }),
    );
  });

  it('positions with left and top instead of the transform when useTransform changes, and back', () => {
    const options: UsePositioningOptions = { position: 'below', align: 'start', offset: () => 0 };
    mount(<Steps steps={[options, { ...options, useTransform: false }, options]} />);
    cy.get('[data-testid="popup"]').should($popup => {
      expect($popup[0].style.transform).to.match(/^translate/);
      expect($popup[0].style.left).to.equal('0px');
      expectBelowStart();
    });
    cy.contains('Next step').click();
    cy.get('[data-testid="popup"]').should($popup => {
      expect($popup[0].style.left).not.to.equal('0px');
      expect($popup[0].style.transform).to.equal('');
      expectBelowStart();
    });
    cy.contains('Next step').click();
    cy.get('[data-testid="popup"]').should($popup => {
      expect($popup[0].style.transform).to.match(/^translate/);
      expect($popup[0].style.left).to.equal('0px');
      expectBelowStart();
    });
  });

  it('restores the partial consumer margin and inset that CSS overwrote when it is disabled', function () {
    skipWithoutAnchors(this);
    const options: UsePositioningOptions = { position: 'below', align: 'start' };
    mount(<Steps steps={[options, { ...options, enabled: false }]} popupStyle={{ marginTop: 4, top: 5 }} />);
    cy.get('[data-testid="popup"]')
      .should($popup => {
        const { style } = $popup[0];
        expect(style.getPropertyValue('position-anchor')).not.to.equal('');
        expect([style.marginTop, style.top]).to.deep.equal(['0px', 'auto']);
      })
      .then($popup => $popup[0].style.setProperty('margin-left', '7px', 'important'));
    cy.contains('Next step').click();
    cy.get('[data-testid="popup"]').should($popup => {
      const { style } = $popup[0];
      expect(style.position).to.equal('');
      expect([style.marginTop, style.marginRight, style.marginBottom, style.marginLeft]).to.deep.equal([
        '4px',
        '',
        '',
        '7px',
      ]);
      expect(style.getPropertyPriority('margin-left')).to.equal('important');
      expect([style.top, style.right, style.bottom, style.left]).to.deep.equal(['5px', '', '', '']);
    });
  });

  // A configured option that needs JavaScript positions in JavaScript, only the function offset adds it
  const autoSizeConfiguration = ({ options }: { options: UsePositioningOptions }) =>
    typeof options.offset === 'function' ? { ...options, autoSize: 'height' as const } : options;
  [{}, { enabled: false }].forEach(next => {
    it(`restores what JavaScript wrote with configured autoSize when it hands off with ${JSON.stringify(
      next,
    )}`, function () {
      skipWithoutAnchors(this);
      const options: UsePositioningOptions = { position: 'below', align: 'start' };
      mount(
        <PositioningConfigurationProvider value={autoSizeConfiguration}>
          <Steps
            steps={[
              { ...options, offset: () => 0 },
              { ...options, ...next },
            ]}
            popupStyle={{ height: 600 }}
          />
        </PositioningConfigurationProvider>,
      );
      // The content is taller than the space on either side of the target
      cy.get('[data-testid="popup"]').should($popup => {
        const { style } = $popup[0];
        expect(style.maxHeight).to.match(/^\d+(\.\d+)?px$/);
        expect(parseFloat(style.maxHeight)).to.be.lessThan(600);
        // The reset of autoSize removes the height
        expect(style.height).to.equal('');
        expect(style.boxSizing).to.equal('border-box');
      });
      cy.contains('Next step').click();
      cy.get('[data-testid="popup"]').should($popup => {
        const { style } = $popup[0];
        expect(style.getPropertyValue('position-anchor') !== '').to.equal(next.enabled !== false);
        expect([style.maxHeight, style.height, style.boxSizing, style.overflowY]).to.deep.equal(['', '600px', '', '']);
        expect($popup[0].getBoundingClientRect().height).to.equal(600);
      });
    });
  });

  (
    [
      // Without a consumer width, narrower than the target
      ['matchTargetSize', { matchTargetSize: 'width' }, { width: undefined, minWidth: 50 }],
      ['autoSize', { autoSize: true }, { height: 600 }],
    ] as const
  ).forEach(([name, option, popupStyle]) => {
    it(`restores what JavaScript wrote for ${name} when it is removed, and writes it again when it is added back`, () => {
      const options: UsePositioningOptions = { position: 'below', align: 'start', offset: () => 0 };
      mount(<Steps steps={[{ ...options, ...option }, options, { ...options, ...option }]} popupStyle={popupStyle} />);
      const expectWritten = () =>
        cy.get('[data-testid="popup"]').should($popup => {
          const { style } = $popup[0];
          if (name === 'matchTargetSize') {
            expect(style.width).to.equal('var(--fui-match-target-size)');
            expect($popup[0].getBoundingClientRect().width).to.equal(ANCHOR.width);
          } else {
            expect(parseFloat(style.maxHeight)).to.be.lessThan(600);
            expect(style.boxSizing).to.equal('border-box');
          }
          expect(style.transform).to.match(/^translate/);
        });
      expectWritten();
      cy.contains('Next step').click();
      cy.get('[data-testid="popup"]').should($popup => {
        const { style } = $popup[0];
        expect(style.transform).to.match(/^translate/);
        expect([
          style.width,
          style.getPropertyValue('--fui-match-target-size'),
          style.maxHeight,
          style.boxSizing,
          style.overflowY,
        ]).to.deep.equal([name === 'matchTargetSize' ? '' : '200px', '', '', '', '']);
        expect($popup[0].getBoundingClientRect()[name === 'matchTargetSize' ? 'width' : 'height']).to.equal(
          name === 'matchTargetSize' ? 50 : 600,
        );
      });
      cy.contains('Next step').click();
      expectWritten();
    });
  });

  (
    [
      // Centered below the target, narrower than the target without matchTargetSize
      ['matchTargetSize', { position: 'below', matchTargetSize: 'width' }, { width: undefined, minWidth: 50 }],
      // Above the target, shorter than its height without the reset of autoSize
      ['autoSize', { position: 'above', autoSize: 'height' }, { height: 200, minHeight: 50 }],
    ] as const
  ).forEach(([name, option, popupStyle]) => {
    it(`places the first completion after ${name} is removed with the size that it restores`, () => {
      const options: UsePositioningOptions = { ...option, offset: () => 0, disableUpdateOnResize: true };
      mount(<Steps steps={[options, { ...options, [name]: undefined }]} popupStyle={popupStyle} />);
      const completions: Rect[] = [];
      cy.get('[data-testid="popup"]')
        .should($popup => {
          expect($popup[0].hasAttribute('data-popper-placement')).to.equal(true);
          expect(toRect($popup[0])[name === 'matchTargetSize' ? 'width' : 'height']).to.equal(
            name === 'matchTargetSize' ? ANCHOR.width : 50,
          );
        })
        .then(async $popup => {
          await nextFrame();
          await nextFrame();
          $popup[0].addEventListener('fui-positioningend', () => completions.push(toRect($popup[0])));
        });
      cy.contains('Next step').click();
      cy.wrap(completions).should('not.be.empty');
      cy.then(() => {
        const [first] = completions;
        if (name === 'matchTargetSize') {
          expect(first.width).to.equal(50);
          expect(first.left + first.width / 2).to.equal(ANCHOR.left + ANCHOR.width / 2);
        } else {
          expect(first.height).to.equal(200);
          expect(first.top + first.height).to.equal(ANCHOR.top);
        }
      });
    });
  });

  const updateAndWait = (
    positioningRef: React.RefObject<PositioningImperativeRef | null>,
    edit: (element: HTMLElement) => void,
  ) =>
    cy
      .get('[data-testid="popup"]')
      .should($popup => expect($popup[0].hasAttribute('data-popper-placement')).to.equal(true))
      .then(
        $popup =>
          new Promise<void>(resolve => {
            $popup[0].addEventListener('fui-positioningend', () => resolve(), { once: true });
            edit($popup[0]);
            positioningRef.current!.updatePosition();
          }),
      );

  it('keeps a consumer transform that JavaScript does not write with useTransform: false on the handoff to CSS', function () {
    skipWithoutAnchors(this);
    const positioningRef = React.createRef<PositioningImperativeRef>();
    const options: UsePositioningOptions = { position: 'below', align: 'start', positioningRef };
    mount(
      <Steps
        steps={[{ ...options, offset: () => 0, useTransform: false }, options]}
        popupStyle={{ transform: 'scale(1)' }}
      />,
    );
    updateAndWait(positioningRef, element => {
      expect(element.style.left).not.to.equal('');
      element.style.transform = 'scale(1.2)';
    });
    cy.contains('Next step').click();
    cy.get('[data-testid="popup"]').should($popup => {
      expect($popup[0].style.getPropertyValue('position-anchor')).not.to.equal('');
      expect($popup[0].style.transform).to.equal('scale(1.2)');
    });
  });

  it('keeps a consumer width that JavaScript does not write with matchTargetSize when it is disabled', () => {
    const positioningRef = React.createRef<PositioningImperativeRef>();
    const options: UsePositioningOptions = {
      position: 'below',
      align: 'start',
      matchTargetSize: 'width',
      positioningRef,
    };
    mount(
      <Steps
        steps={[
          { ...options, offset: () => 0 },
          { ...options, enabled: false },
        ]}
        popupStyle={{ width: 50 }}
      />,
    );
    updateAndWait(positioningRef, element => {
      expect(element.style.getPropertyValue('--fui-match-target-size')).to.equal('100px');
      element.style.width = '60px';
    });
    cy.contains('Next step').click();
    cy.get('[data-testid="popup"]').should($popup => {
      expect($popup[0].style.position).to.equal('');
      expect($popup[0].style.getPropertyValue('--fui-match-target-size')).to.equal('');
      expect($popup[0].style.width).to.equal('60px');
    });
  });

  it('restores the consumer margins that JavaScript overwrote when it is disabled', () => {
    const options: UsePositioningOptions = { position: 'below', align: 'start', offset: () => 0 };
    mount(<Steps steps={[options, { ...options, enabled: false }]} popupStyle={{ marginTop: 4 }} />);
    cy.get('[data-testid="popup"]').should($popup => {
      expect($popup[0].hasAttribute('data-popper-placement')).to.equal(true);
      expect($popup[0].style.margin).to.equal('0px');
    });
    cy.contains('Next step').click();
    cy.get('[data-testid="popup"]').should($popup => {
      const { style } = $popup[0];
      expect([style.marginTop, style.marginRight, style.marginBottom, style.marginLeft]).to.deep.equal([
        '4px',
        '',
        '',
        '',
      ]);
    });
  });

  it('removes the visibility attributes of JavaScript when it is disabled', () => {
    const options: UsePositioningOptions = { position: 'below', align: 'start', offset: () => 0 };
    mount(
      <Steps
        steps={[options, { ...options, enabled: false }]}
        wrapperStyle={{ position: 'absolute', left: 400, top: 200, width: 300, height: 300, overflow: 'auto' }}
        anchor={{ left: 50, top: 100, width: 100, height: 40 }}
      >
        <div style={{ height: 1000 }} />
      </Steps>,
    );
    cy.get('[data-testid="popup"]').should($popup => {
      expect($popup[0].hasAttribute('data-popper-placement')).to.equal(true);
      expect($popup[0].style.getPropertyValue('position-anchor')).to.equal('');
    });
    cy.get('[data-testid="wrapper"]').scrollTo(0, 500);
    cy.get('[data-testid="popup"]').should($popup => {
      expect($popup[0].hasAttribute('data-popper-reference-hidden')).to.equal(true);
      expect($popup[0].hasAttribute('data-popper-escaped')).to.equal(true);
    });
    cy.contains('Next step').click();
    cy.get('[data-testid="popup"]').should($popup => {
      expect($popup[0].style.position).to.equal('');
      ['data-popper-placement', 'data-popper-reference-hidden', 'data-popper-escaped'].forEach(attribute =>
        expect($popup[0].hasAttribute(attribute), attribute).to.equal(false),
      );
    });
    cy.get('[data-testid="wrapper"]').should($wrapper => expect($wrapper[0].scrollTop).to.equal(500));
  });

  it('does not hide a target that is visible in a scaled clipping ancestor', () => {
    mount(
      <div style={{ position: 'absolute', left: 0, top: 0, transform: 'scale(2)', transformOrigin: '0 0' }}>
        <div style={{ position: 'relative', width: 100, height: 100, overflow: 'hidden' }}>
          <ScaledTarget />
        </div>
      </div>,
    );
    cy.get('[data-testid="popup"]').should($popup => {
      expect(anchor().getBoundingClientRect().left).to.equal(150);
      expect($popup[0].hasAttribute('data-placement')).to.equal(true);
      expect($popup[0].hasAttribute('data-popper-reference-hidden')).to.equal(false);
    });
  });

  it('switches to a virtual target with setTarget() in JavaScript, and back to the trigger with CSS', function () {
    skipWithoutAnchors(this);
    const positioningRef = React.createRef<PositioningImperativeRef>();
    mount(<Steps steps={[{ position: 'below', align: 'start', positioningRef }]} />);
    cy.get('[data-testid="popup"]').should($popup => {
      expect($popup[0].style.getPropertyValue('position-anchor')).not.to.equal('');
      expectBelowStart();
    });
    cy.then(() => positioningRef.current!.setTarget({ getBoundingClientRect: () => new DOMRect(100, 120, 20, 30) }));
    cy.get('[data-testid="popup"]').should($popup => {
      expect($popup[0].style.getPropertyValue('position-anchor')).to.equal('');
      expect(anchor().style.getPropertyValue('anchor-name')).to.equal('');
      expect(toRect($popup[0])).to.deep.equal({ left: 100, top: 150, width: 200, height: 100 });
    });
    cy.then(() => positioningRef.current!.setTarget(null));
    cy.get('[data-testid="popup"]').should($popup => {
      expect($popup[0].style.getPropertyValue('position-anchor')).not.to.equal('');
      expect($popup[0].style.transform).to.equal('');
      expectBelowStart();
    });
  });

  it('keeps the anchor of a surface when another surface of the same trigger is removed', function () {
    skipWithoutAnchors(this);
    mount(<SharedTrigger />);
    cy.get('[data-testid="second"]').should($second => {
      expect(anchor().style.getPropertyValue('anchor-name').split(',')).to.have.length(2);
      expect($second[0].getBoundingClientRect().bottom).to.equal(anchor().getBoundingClientRect().top);
      expectBelowStart();
    });
    cy.contains('Remove second').click();
    cy.get('[data-testid="second"]').should('not.exist');
    cy.get('[data-testid="popup"]').should($popup => {
      expect(anchor().style.getPropertyValue('anchor-name')).to.equal(
        $popup[0].style.getPropertyValue('position-anchor'),
      );
      expectBelowStart();
    });
  });

  it('marks the target hidden when it is scrolled out of its scroll container, and visible when scrolled back', () => {
    mount(
      <div
        data-testid="scroller"
        style={{ position: 'absolute', left: 400, top: 200, width: 300, height: 300, overflow: 'auto' }}
      >
        <div style={{ position: 'relative', height: 1000 }}>
          <Steps
            steps={[{ position: 'below', align: 'start' }]}
            anchor={{ left: 50, top: 100, width: 100, height: 40 }}
          />
        </div>
      </div>,
    );
    const hidden = (value: boolean) =>
      cy
        .get('[data-testid="popup"]')
        .should($popup => expect($popup[0].hasAttribute('data-popper-reference-hidden')).to.equal(value));
    hidden(false);
    cy.get('[data-testid="scroller"]').scrollTo(0, 500);
    hidden(true);
    cy.get('[data-testid="scroller"]').scrollTo(0, 0);
    hidden(false);
  });

  it('positions in JavaScript next to a target in a shadow root, whose anchor name CSS can not reach', () => {
    mount(<ShadowFixture popupInShadow={false} />);
    cy.get('[data-testid="popup"]').should($popup => {
      const shadowAnchor = document
        .querySelector('[data-testid="host"]')!
        .shadowRoot!.querySelector('[data-testid="anchor"]') as HTMLElement;
      expect(shadowAnchor.style.getPropertyValue('anchor-name')).to.equal('');
      expect($popup[0].style.getPropertyValue('position-anchor')).to.equal('');
      expect($popup[0].getAttribute('data-placement')).to.equal('below-start');
      const { left, top } = $popup[0].getBoundingClientRect();
      expect(left).to.be.closeTo(50, 1);
      expect(top).to.be.closeTo(110, 1);
    });
  });

  it('marks the target hidden when it is scrolled out of a scroll container in a shadow root, while the surface stays visible', function () {
    skipWithoutAnchors(this);
    mount(<ShadowFixture popupInShadow scroller />);
    const shadow = () => document.querySelector('[data-testid="host"]')?.shadowRoot ?? null;
    const shadowPopup = () => shadow()!.querySelector('[data-testid="popup"]') as HTMLElement;
    const hidden = (value: boolean) =>
      cy.get('[data-testid="host"]').should(() => {
        const surface = shadowPopup();
        // CSS positions the surface, which stays inside the viewport: only the scroll event can notify
        expect(surface.style.getPropertyValue('position-anchor')).not.to.equal('');
        expect(surface.hasAttribute('data-popper-reference-hidden')).to.equal(value);
        const { top, bottom } = surface.getBoundingClientRect();
        expect(top).to.be.at.least(0);
        expect(bottom).to.be.at.most(700);
      });
    hidden(false);
    cy.then(() => {
      shadow()!.querySelector('[data-testid="scroller"]')!.scrollTop = 150;
    });
    hidden(true);
    cy.then(() => {
      shadow()!.querySelector('[data-testid="scroller"]')!.scrollTop = 0;
    });
    hidden(false);
  });

  it('positions in JavaScript when the positioning configuration adds an option that needs it', () => {
    mount(
      <PositioningConfigurationProvider value={({ options }) => ({ ...options, autoSize: 'height' })}>
        <Steps steps={[{ position: 'below', align: 'start', pinned: true }]} popupStyle={{ height: 500 }} />
      </PositioningConfigurationProvider>,
    );
    // There are 360px below the target
    cy.get('[data-testid="popup"]').should($popup => {
      expect($popup[0].style.getPropertyValue('position-anchor')).to.equal('');
      expect(anchor().style.getPropertyValue('anchor-name')).to.equal('');
      expect($popup[0].style.maxHeight).to.equal('360px');
      expect($popup[0].getAttribute('data-placement')).to.equal('below-start');
    });
  });

  it('positions with a function offset that changes without other options, nor resize updates', () => {
    mount(
      <Steps
        steps={[
          { position: 'below', align: 'start', offset: () => 4, disableUpdateOnResize: true },
          { position: 'below', align: 'start', offset: () => 40, disableUpdateOnResize: true },
        ]}
      />,
    );
    cy.get('[data-testid="popup"]').should($popup => {
      expect($popup[0].style.getPropertyValue('position-anchor')).to.equal('');
      expect($popup[0].getBoundingClientRect().top).to.be.closeTo(344, 1);
    });
    cy.contains('Next step').click();
    cy.get('[data-testid="popup"]').should($popup => {
      const { left, top } = $popup[0].getBoundingClientRect();
      expect(left).to.be.closeTo(450, 1);
      expect(top).to.be.closeTo(380, 1);
    });
  });

  (
    [
      ['CSS', {}],
      ['JavaScript', { offset: () => 0 }],
    ] as Array<[string, UsePositioningOptions]>
  ).forEach(([name, extra]) => {
    it(`positions with ${name} with a literal absolute strategy of the positioning configuration`, function () {
      if (name === 'CSS') {
        skipWithoutAnchors(this);
      }
      mount(
        <PositioningConfigurationProvider value={({ options }) => ({ ...options, strategy: 'absolute' })}>
          <Steps
            steps={[{ position: 'below', align: 'start', ...extra }]}
            wrapperStyle={{ position: 'relative', left: 100, top: 50, width: 800, height: 600 }}
          />
        </PositioningConfigurationProvider>,
      );
      cy.get('[data-testid="popup"]').should($popup => {
        expect($popup[0].style.getPropertyValue('position-anchor') !== '').to.equal(name === 'CSS');
        expect(getComputedStyle($popup[0]).position).to.equal('absolute');
        expect($popup[0].offsetParent).to.equal(document.querySelector('[data-testid="wrapper"]'));
        const { left, top } = $popup[0].getBoundingClientRect();
        expect(left).to.be.closeTo(anchor().getBoundingClientRect().left, 1);
        expect(top).to.be.closeTo(anchor().getBoundingClientRect().bottom, 1);
      });
    });
  });

  (
    [
      ['a fixed target inside a static', { width: 100, height: 100 }, 'fixed'],
      ['a target inside a boxless', { display: 'contents' }, 'absolute'],
    ] as const
  ).forEach(([name, wrapperStyle, position]) => {
    it(`does not hide ${name} ancestor that clips overflow`, () => {
      const Fixture = () => {
        const { targetRef, containerRef } = usePositioning({ position: 'below' });
        return (
          <div style={{ overflow: 'hidden', ...wrapperStyle }} data-testid="wrapper">
            <div ref={targetRef} data-testid="anchor" style={{ position, ...ANCHOR }} />
            <div ref={containerRef} data-testid="popup" style={{ width: 200, height: 100 }} />
          </div>
        );
      };
      mount(<Fixture />);
      cy.get('[data-testid="popup"]').should($popup => {
        expect($popup[0].hasAttribute('data-placement')).to.equal(true);
        expect($popup[0].hasAttribute('data-popper-reference-hidden')).to.equal(false);
      });
    });
  });

  it('marks the target hidden when only the target stops rendering, and keeps the placement', function () {
    skipWithoutAnchors(this);
    mount(<Steps steps={[{ position: 'below', align: 'start' }]} />);
    cy.get('[data-testid="popup"]').should($popup => {
      expect($popup[0].getAttribute('data-placement')).to.equal('below-start');
      expect($popup[0].hasAttribute('data-popper-reference-hidden')).to.equal(false);
    });
    cy.then(() => {
      anchor().style.display = 'none';
    });
    cy.get('[data-testid="popup"]').should($popup => {
      expect($popup[0].getAttribute('data-placement')).to.equal('below-start');
      expect($popup[0].hasAttribute('data-popper-reference-hidden')).to.equal(true);
    });
    cy.then(() => {
      anchor().style.display = '';
    });
    cy.get('[data-testid="popup"]').should($popup =>
      expect($popup[0].hasAttribute('data-popper-reference-hidden')).to.equal(false),
    );
  });

  it('positions in JavaScript when there is an arrow', () => {
    render({ options: { position: 'below' }, arrow: true }, false).then(result => {
      expect(result.anchorName).to.equal('');
      // Below the target, centered
      expect(result.rect).to.deep.equal({ left: 400, top: 340, width: 200, height: 100 });
      // The arrow points to the center of the target
      expect(result.arrow!.left + result.arrow!.width / 2).to.be.closeTo(ANCHOR.left + ANCHOR.width / 2, 1);
    });
  });

  it('positions in JavaScript with autoSize', () => {
    // There are 360px below the target
    render({ options: { position: 'below', autoSize: true, pinned: true }, height: 500 }, false).then(result => {
      expect(result.anchorName).to.equal('');
      expect(result.maxHeight).to.equal('360px');
      expect(result.rect.top).to.equal(340);
      expect(result.rect.height).to.equal(360);
    });
  });

  it('positions in JavaScript with a flip boundary rectangle that is new on every render', () => {
    const Fixture = () => {
      const { targetRef, containerRef } = usePositioning({
        position: 'below',
        align: 'start',
        flipBoundary: new DOMRect(0, 0, 1000, 1000),
      });
      return (
        <>
          <div ref={targetRef} data-testid="anchor" style={{ position: 'fixed', ...ANCHOR }} />
          <div ref={containerRef} data-testid="popup" style={{ width: 200, height: 100 }} />
        </>
      );
    };
    mount(<Fixture />);
    cy.get('[data-testid="popup"]').should($popup => {
      expect($popup[0].style.getPropertyValue('position-anchor')).to.equal('');
      expect($popup[0].getAttribute('data-placement')).to.equal('below-start');
      expectBelowStart();
    });
  });

  it('keeps a consumer margin changed with a keyed replacement of the trigger on a handoff from JavaScript', function () {
    skipWithoutAnchors(this);
    const Fixture = () => {
      const [step, setStep] = React.useState(0);
      const javascript = step === 0;
      const { targetRef, containerRef } = usePositioning({
        position: 'below',
        align: 'start',
        enabled: step < 2,
        ...(javascript ? { offset: () => 0 } : {}),
      });
      return (
        <>
          <button onClick={() => setStep(step + 1)}>Next step</button>
          <div
            key={javascript ? 'a' : 'b'}
            ref={targetRef}
            data-testid="anchor"
            style={{ position: 'fixed', ...ANCHOR }}
          />
          <div ref={containerRef} data-testid="popup" style={{ width: 200, height: 100, margin: javascript ? 3 : 5 }} />
        </>
      );
    };
    mount(<Fixture />);
    cy.get('[data-testid="popup"]').should($popup => {
      expect($popup[0].hasAttribute('data-popper-placement')).to.equal(true);
      expect($popup[0].style.margin).to.equal('0px');
    });
    cy.contains('Next step').click();
    cy.get('[data-testid="popup"]').should($popup => {
      expect($popup[0].style.getPropertyValue('position-anchor')).not.to.equal('');
      expect(anchor().style.getPropertyValue('anchor-name')).not.to.equal('');
      expect($popup[0].style.margin).to.equal('0px');
      expectBelowStart();
    });
    cy.contains('Next step').click();
    cy.get('[data-testid="popup"]').should($popup => {
      expect($popup[0].style.position).to.equal('');
      expect($popup[0].style.margin).to.equal('5px');
    });
  });

  (
    [
      ['margin', { margin: 5 }, { marginTop: '5px', marginLeft: '5px' }],
      ['margin-top', { margin: 3, marginTop: 7 }, { marginTop: '7px', marginLeft: '3px' }],
    ] as const
  ).forEach(([name, edited, expected]) => {
    it(`keeps a consumer ${name} changed with a keyed replacement of the trigger in JavaScript`, () => {
      const Fixture = () => {
        const [step, setStep] = React.useState(0);
        const { targetRef, containerRef } = usePositioning({
          position: 'below',
          align: 'start',
          enabled: step < 2,
          offset: () => 0,
        });
        return (
          <>
            <button onClick={() => setStep(step + 1)}>Next step</button>
            <div
              key={step === 0 ? 'a' : 'b'}
              ref={targetRef}
              data-testid="anchor"
              style={{ position: 'fixed', ...ANCHOR }}
            />
            <div
              ref={containerRef}
              data-testid="popup"
              style={{ width: 200, height: 100, ...(step === 0 ? { margin: 3 } : edited) }}
            />
          </>
        );
      };
      mount(<Fixture />);
      cy.get('[data-testid="popup"]').should($popup => {
        expect($popup[0].hasAttribute('data-popper-placement')).to.equal(true);
        expect($popup[0].style.margin).to.equal('0px');
      });
      cy.contains('Next step').click();
      cy.get('[data-testid="popup"]').should($popup => {
        expect($popup[0].hasAttribute('data-popper-placement')).to.equal(true);
        expect($popup[0].style.margin).to.equal('0px');
        expectBelowStart();
      });
      cy.contains('Next step').click();
      cy.get('[data-testid="popup"]').should($popup => {
        expect($popup[0].style.position).to.equal('');
        expect({ marginTop: $popup[0].style.marginTop, marginLeft: $popup[0].style.marginLeft }).to.deep.equal(
          expected,
        );
      });
    });
  });

  (
    [
      ['CSS', {}],
      ['JavaScript', { offset: () => 0 }],
    ] as Array<[string, UsePositioningOptions]>
  ).forEach(([name, extra]) => {
    it(`positions above with ${name} when the positioning configuration replaces the options without a position`, function () {
      if (name === 'CSS') {
        skipWithoutAnchors(this);
      }
      mount(
        <PositioningConfigurationProvider value={() => ({ pinned: true, ...extra })}>
          <Steps steps={[{ position: 'below', align: 'start' }]} />
        </PositioningConfigurationProvider>,
      );
      cy.get('[data-testid="popup"]').should($popup => {
        expect($popup[0].style.getPropertyValue('position-anchor') !== '').to.equal(name === 'CSS');
        expect($popup[0].getAttribute('data-placement')).to.equal('above');
        // Older browsers center on the target in both axes with anchor-center, as in the comparison above
        if (name === 'JavaScript' || supportsSafeAnchorCenter()) {
          expect($popup[0].getBoundingClientRect().bottom).to.be.closeTo(anchor().getBoundingClientRect().top, 1);
        }
      });
    });

    (
      [
        // Clips the trigger with no height
        ['an empty', { left: 0, top: 300, width: 1000, height: 0 }, { left: 450, top: -10 }, undefined],
        // Clips the trigger with an ancestor that does not overlap the clipping ancestor of the trigger
        [
          'a disjoint',
          { left: 400, top: 300, width: 100, height: 100 },
          { left: -150, top: 10 },
          { left: 200, top: 0, width: 100, height: 100 },
        ],
      ] as const
    ).forEach(([clip, outer, target, inner]) => {
      it(`marks the target hidden with ${name} when it spans ${clip} clipping rectangle`, function () {
        if (name === 'CSS') {
          skipWithoutAnchors(this);
        }
        const Fixture = () => {
          const { targetRef, containerRef } = usePositioning({ position: 'below', align: 'start', ...extra });
          const trigger = (
            <div
              ref={targetRef}
              data-testid="anchor"
              style={{ position: 'absolute', width: 200, height: 40, ...target }}
            />
          );
          return (
            <>
              <div style={{ position: 'absolute', overflow: 'hidden', ...outer }}>
                {inner ? <div style={{ position: 'absolute', overflow: 'hidden', ...inner }}>{trigger}</div> : trigger}
              </div>
              <div ref={containerRef} data-testid="popup" style={{ width: 200, height: 100 }} />
            </>
          );
        };
        mount(<Fixture />);
        cy.get('[data-testid="popup"]').should($popup => {
          expect($popup[0].style.getPropertyValue('position-anchor') !== '').to.equal(name === 'CSS');
          expect($popup[0].hasAttribute('data-placement')).to.equal(true);
          expect($popup[0].hasAttribute('data-popper-reference-hidden')).to.equal(true);
        });
      });
    });
  });

  (
    [
      ['first, edit, second', ['first', 'edit', 'second']],
      ['second, edit, first', ['second', 'edit', 'first']],
      ['first, second', ['first', 'second']],
      ['second, first', ['second', 'first']],
    ] as const
  ).forEach(([name, actions]) => {
    it(`keeps a container positioned with CSS by two hooks until both are disabled: ${name}`, function () {
      skipWithoutAnchors(this);
      const Fixture = () => {
        const [enabled, setEnabled] = React.useState({ first: true, second: true });
        const [margin, setMargin] = React.useState(3);
        const options = { position: 'below', align: 'start' } as const;
        const first = usePositioning({ ...options, enabled: enabled.first });
        const second = usePositioning({ ...options, enabled: enabled.second });
        const targetRef = React.useCallback(
          (node: HTMLElement | null) => [first, second].forEach(hook => hook.targetRef(node)),
          // eslint-disable-next-line react-hooks/exhaustive-deps
          [first.targetRef, second.targetRef],
        );
        const containerRef = React.useCallback(
          (node: HTMLElement | null) => [first, second].forEach(hook => hook.containerRef(node)),
          // eslint-disable-next-line react-hooks/exhaustive-deps
          [first.containerRef, second.containerRef],
        );
        return (
          <>
            <button data-testid="first" onClick={() => setEnabled(state => ({ ...state, first: false }))} />
            <button data-testid="second" onClick={() => setEnabled(state => ({ ...state, second: false }))} />
            <button data-testid="edit" onClick={() => setMargin(5)} />
            <div ref={targetRef} data-testid="anchor" style={{ position: 'fixed', ...ANCHOR }} />
            <div ref={containerRef} data-testid="popup" style={{ width: 200, height: 100, margin }} />
          </>
        );
      };
      mount(<Fixture />);
      const expectPositioned = (edited: boolean) =>
        cy.get('[data-testid="popup"]').should($popup => {
          const { style } = $popup[0];
          expect(style.position).to.equal('fixed');
          expect(style.inset).to.equal('auto');
          expect(style.getPropertyValue('position-area')).to.not.equal('');
          expect(anchor().style.getPropertyValue('anchor-name').split(', ')).to.include(
            style.getPropertyValue('position-anchor'),
          );
          expect($popup[0].getAttribute('data-placement')).to.equal('below-start');
          expect(style.margin).to.equal(edited ? '5px' : '0px');
          if (!edited) {
            expectBelowStart();
          }
        });
      expectPositioned(false);
      actions.forEach((action, index) => {
        cy.get(`[data-testid="${action}"]`).click();
        const done = actions.slice(0, index + 1);
        if (done.includes('first') && done.includes('second')) {
          cy.get('[data-testid="popup"]').should($popup => {
            const { style } = $popup[0];
            expect(style.position).to.equal('');
            expect(style.inset).to.equal('');
            expect(style.getPropertyValue('position-anchor')).to.equal('');
            expect(style.getPropertyValue('position-area')).to.equal('');
            expect(style.getPropertyValue('position-try-fallbacks')).to.equal('');
            expect($popup[0].hasAttribute('data-placement')).to.equal(false);
            expect(style.margin).to.equal(done.includes('edit') ? '5px' : '3px');
            expect(anchor().style.getPropertyValue('anchor-name')).to.equal('');
          });
        } else {
          expectPositioned(done.includes('edit'));
        }
      });
    });
  });

  (
    [
      ['first, edit, second', ['first', 'edit', 'second']],
      ['second, edit, first', ['second', 'edit', 'first']],
      ['edit, first, second', ['edit', 'first', 'second']],
      ['edit, second, first', ['edit', 'second', 'first']],
    ] as const
  ).forEach(([name, actions]) => {
    it(`keeps a container positioned by two hooks until both are disabled: ${name}`, () => {
      const Fixture = () => {
        const [enabled, setEnabled] = React.useState({ first: true, second: true });
        const [margin, setMargin] = React.useState(3);
        const options = { position: 'below', align: 'start', offset: () => 0 } as const;
        const first = usePositioning({ ...options, enabled: enabled.first });
        const second = usePositioning({ ...options, enabled: enabled.second });
        const targetRef = React.useCallback(
          (node: HTMLElement | null) => [first, second].forEach(hook => hook.targetRef(node)),
          // eslint-disable-next-line react-hooks/exhaustive-deps
          [first.targetRef, second.targetRef],
        );
        const containerRef = React.useCallback(
          (node: HTMLElement | null) => [first, second].forEach(hook => hook.containerRef(node)),
          // eslint-disable-next-line react-hooks/exhaustive-deps
          [first.containerRef, second.containerRef],
        );
        return (
          <>
            <button data-testid="first" onClick={() => setEnabled(state => ({ ...state, first: false }))} />
            <button data-testid="second" onClick={() => setEnabled(state => ({ ...state, second: false }))} />
            <button data-testid="edit" onClick={() => setMargin(5)} />
            <div ref={targetRef} data-testid="anchor" style={{ position: 'fixed', ...ANCHOR }} />
            <div ref={containerRef} data-testid="popup" style={{ width: 200, height: 100, margin }} />
          </>
        );
      };
      mount(<Fixture />);
      cy.get('[data-testid="popup"]').should($popup => {
        expect($popup[0].hasAttribute('data-popper-placement')).to.equal(true);
        expect($popup[0].style.margin).to.equal('0px');
        expectBelowStart();
      });
      actions.forEach((action, index) => {
        cy.get(`[data-testid="${action}"]`).click();
        const done = actions.slice(0, index + 1);
        if (done.includes('first') && done.includes('second')) {
          cy.get('[data-testid="popup"]').should($popup => {
            expect($popup[0].style.position).to.equal('');
            expect($popup[0].hasAttribute('data-popper-placement')).to.equal(false);
            expect($popup[0].style.margin).to.equal('5px');
          });
        } else {
          cy.get('[data-testid="popup"]').should($popup => {
            expect($popup[0].style.position).to.equal('fixed');
            expect($popup[0].hasAttribute('data-popper-placement')).to.equal(true);
            if (done.includes('edit')) {
              expect($popup[0].style.margin).to.equal('5px');
            } else {
              expect($popup[0].style.margin).to.equal('0px');
              expectBelowStart();
            }
          });
        }
      });
    });
  });

  type Hook = UsePositioningOptions & { anchorName: 'first' | 'second' };
  const TARGETS = { first: ANCHOR, second: { ...ANCHOR, left: 150, top: 400 } };

  const withoutName = ({ anchorName, ...options }: Hook): UsePositioningOptions => options;

  /** Two hooks that position the same container, each next to its target */
  const TwoHooks: React.FC<{ first: Hook; second: Hook }> = props => {
    const [enabled, setEnabled] = React.useState({ first: true, second: true });
    const positioningRefs = {
      first: React.useRef<PositioningImperativeRef>(null),
      second: React.useRef<PositioningImperativeRef>(null),
    };
    const first = usePositioning({
      ...withoutName(props.first),
      enabled: enabled.first,
      positioningRef: positioningRefs.first,
    });
    const second = usePositioning({
      ...withoutName(props.second),
      enabled: enabled.second,
      positioningRef: positioningRefs.second,
    });
    const containerRef = React.useCallback(
      (node: HTMLElement | null) => [first, second].forEach(hook => hook.containerRef(node)),
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [first.containerRef, second.containerRef],
    );
    const hooksOf = (name: Hook['anchorName']) =>
      [first, second].filter((_, index) => [props.first, props.second][index].anchorName === name);
    const firstTargetRef = React.useCallback(
      (node: HTMLElement | null) => hooksOf('first').forEach(hook => hook.targetRef(node)),
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [first.targetRef, second.targetRef],
    );
    const secondTargetRef = React.useCallback(
      (node: HTMLElement | null) => hooksOf('second').forEach(hook => hook.targetRef(node)),
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [first.targetRef, second.targetRef],
    );
    return (
      <>
        <button data-testid="first" onClick={() => setEnabled(state => ({ ...state, first: false }))} />
        <button data-testid="second" onClick={() => setEnabled(state => ({ ...state, second: false }))} />
        <button
          data-testid="both"
          onClick={() => {
            positioningRefs.first.current?.updatePosition();
            positioningRefs.second.current?.updatePosition();
            setEnabled({ first: false, second: false });
          }}
        />
        <div ref={firstTargetRef} style={{ position: 'fixed', ...TARGETS.first }} />
        <div ref={secondTargetRef} style={{ position: 'fixed', ...TARGETS.second }} />
        <div ref={containerRef} data-testid="popup" style={{ margin: 3 }}>
          <div style={{ width: 200, height: 100 }} />
        </div>
      </>
    );
  };

  /** The container is next to the target of the hook, with its placement and its width, without scroll updates */
  const expectPositionedBy = (hook: Hook) =>
    cy.get('[data-testid="popup"]').should($popup => {
      const target = TARGETS[hook.anchorName];
      const rect = $popup[0].getBoundingClientRect();
      expect(rect.left).to.be.closeTo(target.left, 0.5);
      expect(rect.top).to.be.closeTo(
        hook.position === 'above' ? target.top - rect.height : target.top + target.height,
        0.5,
      );
      expect(rect.width).to.be.closeTo(hook.matchTargetSize === 'width' ? target.width : 200, 0.5);
      expect($popup[0].getAttribute('data-placement')).to.equal(`${hook.position}-start`);
    });
  const expectReleased = () =>
    cy.get('[data-testid="popup"]').should($popup => {
      const { style } = $popup[0];
      expect(style.cssText).to.equal('margin: 3px;');
      expect(
        $popup[0]
          .getAttributeNames()
          .filter(name => name.startsWith('data-placement') || name.startsWith('data-popper')),
      ).to.deep.equal([]);
    });

  const JS_BELOW = { position: 'below', align: 'start', offset: () => 0, disableUpdateOnResize: true } as const;
  const CSS_ABOVE = { position: 'above', align: 'start', matchTargetSize: 'width' } as const;
  const JS_BELOW_MATCH = { ...JS_BELOW, matchTargetSize: 'width' } as const;
  (
    [
      [
        'with JavaScript for different targets',
        { ...JS_BELOW, anchorName: 'first' },
        { ...JS_BELOW, anchorName: 'second' },
      ],
      [
        'with CSS and JavaScript that match the target width',
        { ...CSS_ABOVE, anchorName: 'first' },
        { ...JS_BELOW_MATCH, anchorName: 'first' },
      ],
      [
        'with JavaScript and CSS that match the target width',
        { ...JS_BELOW_MATCH, anchorName: 'first' },
        { ...CSS_ABOVE, anchorName: 'first' },
      ],
      [
        'with CSS and JavaScript for different targets',
        { ...CSS_ABOVE, anchorName: 'second' },
        { ...JS_BELOW, anchorName: 'first' },
      ],
    ] as [string, Hook, Hook][]
  ).forEach(([name, first, second]) => {
    const css = [first, second].some(hook => !hook.offset);
    (['first', 'second'] as const).forEach(released => {
      it(`positions the container with the other hook when the ${released} of two hooks ${name} is disabled`, function () {
        if (css) {
          skipWithoutAnchors(this);
        }
        mount(<TwoHooks first={first} second={second} />);
        cy.get('[data-testid="popup"]').should($popup => expect($popup[0].style.position).to.equal('fixed'));
        cy.get(`[data-testid="${released}"]`).click();
        expectPositionedBy(released === 'first' ? second : first);
        cy.get(`[data-testid="${released === 'first' ? 'second' : 'first'}"]`).click();
        expectReleased();
      });
    });

    it(`restores the container when two hooks ${name} are disabled during an update`, function () {
      if (css) {
        skipWithoutAnchors(this);
      }
      mount(<TwoHooks first={first} second={second} />);
      cy.get('[data-testid="popup"]').should($popup => expect($popup[0].style.position).to.equal('fixed'));
      cy.get('[data-testid="both"]').click();
      expectReleased();
      // The in-flight update of a released hook doesn't write
      cy.wait(50);
      expectReleased();
    });
  });

  it('keeps a position manager of @fluentui/react-positioning positioning the same container when the hook is disabled', () => {
    const Fixture = () => {
      const [enabled, setEnabled] = React.useState(true);
      const [left, setLeft] = React.useState(TARGETS.second.left);
      const positioningRef = React.useRef<PositioningImperativeRef>(null);
      const hook = usePositioning({ ...JS_BELOW, enabled });
      const engine = useEnginePositioning({
        position: 'below',
        align: 'start',
        strategy: 'fixed',
        disableUpdateOnResize: true,
        positioningRef,
      });
      const containerRef = React.useCallback(
        (node: HTMLElement | null) => {
          hook.containerRef(node);
          engine.containerRef.current = node;
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [hook.containerRef, engine.containerRef],
      );
      return (
        <>
          <button data-testid="disable" onClick={() => setEnabled(false)} />
          <button data-testid="move" onClick={() => setLeft(300)} />
          <button data-testid="update" onClick={() => positioningRef.current?.updatePosition()} />
          <div ref={hook.targetRef} style={{ position: 'fixed', ...TARGETS.first }} />
          <div ref={engine.targetRef} style={{ position: 'fixed', ...TARGETS.second, left }} />
          <div ref={containerRef} data-testid="popup" style={{ margin: 3 }}>
            <div style={{ width: 200, height: 100 }} />
          </div>
        </>
      );
    };
    const expectBelowSecond = (left: number) =>
      cy.get('[data-testid="popup"]').should($popup => {
        const rect = $popup[0].getBoundingClientRect();
        expect(rect.left).to.be.closeTo(left, 0.5);
        expect(rect.top).to.be.closeTo(TARGETS.second.top + TARGETS.second.height, 0.5);
        expect($popup[0].style.position).to.equal('fixed');
        expect($popup[0].getAttribute('data-popper-placement')).to.equal('bottom-start');
        expect($popup[0].hasAttribute('data-placement')).to.equal(false);
      });

    mount(<Fixture />);
    cy.get('[data-testid="popup"]').should($popup => {
      expect($popup[0].getAttribute('data-placement')).to.equal('below-start');
    });
    cy.get('[data-testid="disable"]').click();
    expectBelowSecond(TARGETS.second.left);
    cy.get('[data-testid="move"]').click();
    cy.get('[data-testid="update"]').click();
    expectBelowSecond(300);
  });
});
