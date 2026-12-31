import * as React from 'react';
import { mount } from '@fluentui/scripts-cypress';
import { createMotionComponent } from './createMotionComponent';
import { MotionBehaviourProvider } from '../contexts/MotionBehaviourContext';

describe('createMotionComponent', () => {
  const noop = () => {
    return;
  };
  let originalPersist: (() => void) | undefined;

  beforeEach(() => {
    cy.window().then(win => {
      originalPersist = win.Animation?.prototype.persist;
      const orig = win.matchMedia;
      Object.defineProperty(win, 'matchMedia', {
        configurable: true,
        value: (query: string) => {
          if (query.includes('prefers-reduced-motion')) {
            return {
              matches: false,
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
    });
  });

  afterEach(() => {
    cy.window().then(win => {
      if (win.Animation?.prototype && originalPersist && !win.Animation.prototype.persist) {
        win.Animation.prototype.persist = originalPersist;
      }
    });
  });

  it('does not cancel the new playback cycle when replaying an infinite motion via replayKey', () => {
    const LoopingMotion = createMotionComponent({
      keyframes: [{ opacity: 0.2 }, { opacity: 1 }],
      duration: 2000,
      iterations: Infinity,
    });

    const TestComponent = () => {
      const [replayKey, setReplayKey] = React.useState(0);
      const [starts, setStarts] = React.useState(0);
      const [cancels, setCancels] = React.useState(0);

      return (
        <>
          <button id="replay" onClick={() => setReplayKey(k => k + 1)}>
            Replay
          </button>
          <LoopingMotion
            replayKey={replayKey}
            onMotionStart={() => setStarts(s => s + 1)}
            onMotionCancel={() => setCancels(c => c + 1)}
          >
            <div id="target">Looping</div>
          </LoopingMotion>
          <div id="starts">{starts}</div>
          <div id="cancels">{cancels}</div>
        </>
      );
    };

    mount(<TestComponent />);
    cy.get('#starts')
      .invoke('text')
      .then(initialText => {
        const initialStarts = Number(initialText);
        expect(initialStarts).to.be.greaterThan(0);

        cy.window().then(
          win =>
            new Cypress.Promise<void>(resolve => {
              win.requestAnimationFrame(() => win.requestAnimationFrame(() => resolve()));
            }),
        );

        cy.get('#replay').click();
        cy.get('#starts').should('have.text', String(initialStarts + 1));

        // Allow queued native WAAPI cancel events to flush
        cy.window().then(
          win =>
            new Cypress.Promise<void>(resolve => {
              win.requestAnimationFrame(() => win.requestAnimationFrame(() => resolve()));
            }),
        );

        cy.get('#cancels').should('have.text', '0');
        cy.get('#target').should($el => {
          expect($el[0].getAnimations().length).to.be.greaterThan(0);
        });
      });
  });

  it('safely skips and resumes an infinite motion when MotionBehaviourProvider toggles between default and skip', () => {
    const LoopingMotion = createMotionComponent({
      keyframes: [{ opacity: 0.2 }, { opacity: 1 }],
      duration: 2000,
      iterations: Infinity,
    });

    const TestComponent = () => {
      const [skip, setSkip] = React.useState(false);
      const [finishes, setFinishes] = React.useState(0);
      const [cancels, setCancels] = React.useState(0);

      return (
        <>
          <button id="toggle-skip" onClick={() => setSkip(s => !s)}>
            Toggle Skip
          </button>
          <MotionBehaviourProvider value={skip ? 'skip' : 'default'}>
            <LoopingMotion onMotionFinish={() => setFinishes(f => f + 1)} onMotionCancel={() => setCancels(c => c + 1)}>
              <div id="target">Looping</div>
            </LoopingMotion>
          </MotionBehaviourProvider>
          <div id="finishes">{finishes}</div>
          <div id="cancels">{cancels}</div>
        </>
      );
    };

    mount(<TestComponent />);

    cy.get('#target').should($el => {
      expect($el[0].getAnimations().length).to.be.greaterThan(0);
    });

    // Switch to skip: cancels infinite animation cleanly, fires onMotionFinish, no onMotionCancel
    cy.get('#toggle-skip').click();
    cy.get('#finishes').should('have.text', '1');
    cy.get('#cancels').should('have.text', '0');
    cy.get('#target').should($el => {
      expect($el[0].getAnimations().length).to.equal(0);
    });

    // Switch back to default: infinite animation resumes
    cy.get('#toggle-skip').click();
    cy.get('#target').should($el => {
      expect($el[0].getAnimations().length).to.be.greaterThan(0);
    });
    cy.get('#cancels').should('have.text', '0');
  });

  it('replays a finite motion with a saved negative playbackRate backwards from endTime without finishing immediately', () => {
    const FiniteMotion = createMotionComponent({
      keyframes: [{ opacity: 0 }, { opacity: 1 }],
      duration: 1500,
    });

    const TestComponent = () => {
      const [replayKey, setReplayKey] = React.useState(0);
      const [finishes, setFinishes] = React.useState(0);
      const imperativeRef = React.useRef<import('../types').MotionImperativeRef>(null);

      return (
        <>
          <button id="reverse-rate" onClick={() => imperativeRef.current?.setPlaybackRate(-1)}>
            Set Reverse
          </button>
          <button id="pause" onClick={() => imperativeRef.current?.setPlayState('paused')}>
            Pause
          </button>
          <button id="replay" onClick={() => setReplayKey(k => k + 1)}>
            Replay
          </button>
          <FiniteMotion
            imperativeRef={imperativeRef}
            replayKey={replayKey}
            onMotionFinish={() => setFinishes(f => f + 1)}
          >
            <div id="target">FiniteReverse</div>
          </FiniteMotion>
          <div id="finishes">{finishes}</div>
        </>
      );
    };

    mount(<TestComponent />);
    cy.get('#reverse-rate').click();

    // Replay while running with negative playbackRate: should start near 1500ms and run backwards, not finish immediately
    cy.get('#replay').click();
    cy.get('#target').should($el => {
      const animations = $el[0].getAnimations();
      expect(animations.length).to.equal(1);
      expect(animations[0].playState).to.equal('running');
      expect(animations[0].playbackRate).to.equal(-1);
      expect(Number(animations[0].currentTime)).to.be.greaterThan(500);
    });

    // Pause and replay again: should sit paused at endTime (1500ms) with playbackRate -1
    cy.get('#pause').click();
    cy.get('#replay').click();
    cy.get('#target').should($el => {
      const animations = $el[0].getAnimations();
      expect(animations.length).to.equal(1);
      expect(animations[0].playState).to.equal('paused');
      expect(animations[0].playbackRate).to.equal(-1);
      expect(Number(animations[0].currentTime)).to.equal(1500);
    });
  });

  it('holds reduced-motion fill and clears it on reconfiguration for a looping motion without Animation.prototype.persist', () => {
    let mediaMatches = true;
    const listeners = new Set<(event: MediaQueryListEvent) => void>();

    cy.window().then(win => {
      delete (win.Animation.prototype as { persist?: () => void }).persist;

      const orig = win.matchMedia;
      Object.defineProperty(win, 'matchMedia', {
        configurable: true,
        value: (query: string) => {
          if (query.includes('prefers-reduced-motion')) {
            return {
              get matches() {
                return mediaMatches;
              },
              media: query,
              onchange: null,
              addListener: noop,
              removeListener: noop,
              addEventListener: (_type: string, cb: (event: MediaQueryListEvent) => void) => {
                listeners.add(cb);
              },
              removeEventListener: (_type: string, cb: (event: MediaQueryListEvent) => void) => {
                listeners.delete(cb);
              },
              dispatchEvent: () => false,
            };
          }
          return orig.call(win, query);
        },
      });
    });

    const LoopingMotion = createMotionComponent({
      keyframes: [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }],
      duration: 1500,
      iterations: Infinity,
      reducedMotion: {
        keyframes: [{ opacity: 0.2 }],
        duration: 1,
        iterations: 1,
      },
    });

    const TestComponent = () => (
      <>
        <button
          id="disable-reduced-motion"
          onClick={() => {
            mediaMatches = false;
            listeners.forEach(cb => cb({ matches: false } as MediaQueryListEvent));
          }}
        >
          Disable Reduced Motion
        </button>
        <LoopingMotion>
          <div id="target">LoopingNoPersist</div>
        </LoopingMotion>
      </>
    );

    mount(<TestComponent />);

    // Native WAAPI fill holds the finished reduced-motion opacity without writing inline styles
    cy.get('#target').should($el => {
      const el = $el[0];
      expect(el.style.opacity).to.equal('');
      expect(Number(getComputedStyle(el).opacity)).to.be.closeTo(0.2, 0.01);
    });

    // Leaving reduced motion cancels the reduced-motion animation and clears its filled opacity
    cy.get('#disable-reduced-motion').click();
    cy.get('#target').should($el => {
      const el = $el[0];
      expect(el.style.opacity).to.equal('');
      expect(Number(getComputedStyle(el).opacity)).to.be.closeTo(1, 0.01);
      expect(el.getAnimations().length).to.be.greaterThan(0);
    });
  });
});
