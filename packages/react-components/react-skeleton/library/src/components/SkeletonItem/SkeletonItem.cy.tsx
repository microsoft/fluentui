import * as React from 'react';
import { mount } from '@fluentui/scripts-cypress';
import { MotionBehaviourProvider } from '@fluentui/react-motion';
import { Provider_unstable } from '@fluentui/react-shared-contexts';
import { Skeleton } from '../Skeleton/Skeleton';
import { SkeletonItem } from './SkeletonItem';

function parseTranslateX(transform: string): number {
  const match = transform.match(/matrix\(([^)]+)\)/);
  if (!match) {
    throw new Error(`Expected 2D matrix transform, received "${transform}"`);
  }
  const parts = match[1].split(',').map(part => Number.parseFloat(part.trim()));
  return parts[4];
}

function stubReducedMotion(win: Cypress.AUTWindow, matches: boolean): void {
  const noop = () => undefined;
  const orig = win.matchMedia;
  Object.defineProperty(win, 'matchMedia', {
    configurable: true,
    value: (query: string) => {
      if (query.includes('prefers-reduced-motion')) {
        return {
          matches,
          media: query,
          onchange: null,
          addListener: noop,
          removeListener: noop,
          addEventListener: noop,
          removeEventListener: noop,
          dispatchEvent: () => false,
        };
      }
      return orig.call(win, query);
    },
  });
}

describe('SkeletonItem WAAPI motion', () => {
  beforeEach(() => {
    cy.window().then(win => {
      stubReducedMotion(win, false);
    });
  });

  it('sweeps wave left-to-right in LTR and right-to-left in RTL at asymmetric times', () => {
    mount(
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', width: '200px' }}>
        <Provider_unstable value={{ dir: 'ltr', targetDocument: document }}>
          <SkeletonItem id="wave-ltr" style={{ width: '200px' }} />
        </Provider_unstable>
        <Provider_unstable value={{ dir: 'rtl', targetDocument: document }}>
          <SkeletonItem id="wave-rtl" style={{ width: '200px' }} />
        </Provider_unstable>
      </div>,
    );

    cy.get('#wave-ltr [data-fui-skeleton-overlay]').then($el => {
      const overlay = $el[0];
      const animations = overlay.getAnimations();
      expect(animations).to.have.length(1);
      const anim = animations[0];
      expect(anim.playState).to.equal('running');
      expect(anim.effect?.getComputedTiming().iterations).to.equal(Infinity);

      // Pause at 25% (750ms of 3000ms): LTR moves from -200px toward +200px, so tx < 0
      anim.pause();
      anim.currentTime = 750;
      const tx25 = parseTranslateX(getComputedStyle(overlay).transform);
      expect(tx25).to.be.lessThan(0);

      // At 75% (2250ms of 3000ms): LTR has crossed center, so tx > 0
      anim.currentTime = 2250;
      const tx75 = parseTranslateX(getComputedStyle(overlay).transform);
      expect(tx75).to.be.greaterThan(0);
    });

    cy.get('#wave-rtl [data-fui-skeleton-overlay]').then($el => {
      const overlay = $el[0];
      const animations = overlay.getAnimations();
      expect(animations).to.have.length(1);
      const anim = animations[0];
      expect(anim.playState).to.equal('running');

      // Pause at 25% (750ms of 3000ms): RTL moves from +200px toward -200px, so tx > 0
      anim.pause();
      anim.currentTime = 750;
      const tx25 = parseTranslateX(getComputedStyle(overlay).transform);
      expect(tx25).to.be.greaterThan(0);

      // At 75% (2250ms of 3000ms): RTL has crossed center, so tx < 0
      anim.currentTime = 2250;
      const tx75 = parseTranslateX(getComputedStyle(overlay).transform);
      expect(tx75).to.be.lessThan(0);
    });
  });

  it('animates pulse opacity to 0.4 at 50% and keeps pulse visible when skeletonMotion is null', () => {
    mount(
      <div
        style={
          {
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
            width: '160px',
            '--colorNeutralStencil1': 'rgb(230, 230, 230)',
            '--colorNeutralStencil1Alpha': 'rgba(0, 0, 0, 0.1)',
          } as React.CSSProperties
        }
      >
        <SkeletonItem id="pulse-animated" animation="pulse" style={{ width: '160px' }} />
        <SkeletonItem id="pulse-static" animation="pulse" skeletonMotion={null} style={{ width: '160px' }} />
        <SkeletonItem
          id="pulse-translucent"
          animation="pulse"
          appearance="translucent"
          skeletonMotion={null}
          style={{ width: '160px' }}
        />
      </div>,
    );

    cy.get('#pulse-animated [data-fui-skeleton-overlay]').then($el => {
      const overlay = $el[0];
      const animations = overlay.getAnimations();
      expect(animations).to.have.length(1);
      const anim = animations[0];
      expect(anim.playState).to.equal('running');
      expect(anim.effect?.getComputedTiming().duration).to.equal(1000);
      expect(anim.effect?.getComputedTiming().iterations).to.equal(Infinity);

      anim.pause();
      anim.currentTime = 500;
      expect(Number.parseFloat(getComputedStyle(overlay).opacity)).to.be.closeTo(0.4, 0.05);
      expect(getComputedStyle(overlay).backgroundColor).to.equal('rgb(230, 230, 230)');
    });

    cy.get('#pulse-static [data-fui-skeleton-overlay]').then($el => {
      const overlay = $el[0];
      expect(overlay.getAnimations()).to.have.length(0);
      expect(Number.parseFloat(getComputedStyle(overlay).opacity)).to.equal(1);
      expect(getComputedStyle(overlay).backgroundColor).to.equal('rgb(230, 230, 230)');
    });

    cy.get('#pulse-translucent [data-fui-skeleton-overlay]').then($el => {
      const overlay = $el[0];
      expect(overlay.getAnimations()).to.have.length(0);
      expect(Number.parseFloat(getComputedStyle(overlay).opacity)).to.equal(1);
      expect(getComputedStyle(overlay).backgroundColor).to.equal('rgba(0, 0, 0, 0.1)');
      expect(getComputedStyle(overlay).backgroundImage).to.equal('none');
    });
  });

  it('handles MotionBehaviourProvider value="skip" and resumes when toggled back to default', () => {
    const TestComponent = () => {
      const [behaviour, setBehaviour] = React.useState<'skip' | 'default'>('skip');
      return (
        <div>
          <button id="toggle-behaviour" onClick={() => setBehaviour(b => (b === 'skip' ? 'default' : 'skip'))}>
            Toggle
          </button>
          <MotionBehaviourProvider value={behaviour}>
            <SkeletonItem id="skip-item" style={{ width: '160px' }} />
          </MotionBehaviourProvider>
        </div>
      );
    };

    mount(<TestComponent />);

    cy.get('#skip-item [data-fui-skeleton-overlay]').should($el => {
      expect($el[0].getAnimations()).to.have.length(0);
    });

    cy.get('#toggle-behaviour').click();

    cy.get('#skip-item [data-fui-skeleton-overlay]').should($el => {
      const animations = $el[0].getAnimations();
      expect(animations).to.have.length(1);
      expect(animations[0].playState).to.equal('running');
      expect(animations[0].effect?.getComputedTiming().iterations).to.equal(Infinity);
    });
  });

  it('reconfigures dir and duration dynamically without remounting the root element', () => {
    const TestComponent = () => {
      const [dir, setDir] = React.useState<'ltr' | 'rtl'>('ltr');
      const [duration, setDuration] = React.useState(3000);
      return (
        <div>
          <button
            id="reconfigure"
            onClick={() => {
              setDir('rtl');
              setDuration(1200);
            }}
          >
            Reconfigure
          </button>
          <Provider_unstable value={{ dir, targetDocument: document }}>
            <SkeletonItem id="dynamic-item" skeletonMotion={{ duration }} style={{ width: '200px' }} />
          </Provider_unstable>
        </div>
      );
    };

    mount(<TestComponent />);

    let initialRoot: Element;
    cy.get('#dynamic-item').then($el => {
      initialRoot = $el[0];
    });

    cy.get('#reconfigure').click();

    cy.get('#dynamic-item').then($el => {
      expect($el[0]).to.equal(initialRoot);
    });

    cy.get('#dynamic-item [data-fui-skeleton-overlay]').then($el => {
      const overlay = $el[0];
      const animations = overlay.getAnimations();
      expect(animations).to.have.length(1);
      const anim = animations[0];
      expect(anim.effect?.getComputedTiming().duration).to.equal(1200);

      // Pause at 25% (300ms of 1200ms) and verify RTL direction (tx > 0)
      anim.pause();
      anim.currentTime = 300;
      const tx25 = parseTranslateX(getComputedStyle(overlay).transform);
      expect(tx25).to.be.greaterThan(0);
    });
  });

  it('settles cleanly in static resting state under prefers-reduced-motion', () => {
    cy.window().then(win => {
      stubReducedMotion(win, true);
    });

    mount(
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', width: '160px' }}>
        <SkeletonItem id="reduced-wave" animation="wave" style={{ width: '160px' }} />
        <SkeletonItem id="reduced-pulse" animation="pulse" style={{ width: '160px' }} />
      </div>,
    );

    cy.get('#reduced-wave [data-fui-skeleton-overlay]').should($el => {
      const overlay = $el[0];
      // 1ms fill: 'none' animation finishes immediately and leaves no active fill effect
      expect(overlay.getAnimations()).to.have.length(0);
      const tx = parseTranslateX(getComputedStyle(overlay).transform);
      expect(tx).to.be.closeTo(-160, 1);
    });

    cy.get('#reduced-pulse [data-fui-skeleton-overlay]').should($el => {
      const overlay = $el[0];
      expect(overlay.getAnimations()).to.have.length(0);
      expect(Number.parseFloat(getComputedStyle(overlay).opacity)).to.equal(1);
    });
  });

  it('mounts and cleans up 100 SkeletonItems cleanly', () => {
    const TestComponent = () => {
      const [mounted, setMounted] = React.useState(true);
      return (
        <div>
          <button id="unmount" onClick={() => setMounted(false)}>
            Unmount
          </button>
          {mounted && (
            <Skeleton id="scale-skeleton">
              {Array.from({ length: 100 }, (_, index) => (
                <SkeletonItem key={index} style={{ width: '120px' }} />
              ))}
            </Skeleton>
          )}
        </div>
      );
    };

    mount(<TestComponent />);

    cy.get('#scale-skeleton [data-fui-skeleton-overlay]').should($overlays => {
      expect($overlays).to.have.length(100);
      const runningCount = Array.from($overlays).filter(overlay =>
        overlay.getAnimations().some(anim => anim.playState === 'running'),
      ).length;
      expect(runningCount).to.equal(100);
    });

    cy.get('#unmount').click();
    cy.get('#scale-skeleton').should('not.exist');
    cy.document().should(doc => {
      expect(doc.getAnimations()).to.have.length(0);
    });
  });
});
