import 'cypress-real-events';
import * as React from 'react';
import { mount as mountBase } from '@fluentui/scripts-cypress';
import { FluentProvider } from '@fluentui/react-provider';
import { teamsLightTheme } from '@fluentui/react-theme';
import { Button } from '@fluentui/react-button';
import { Tooltip } from './index';

const mount = (element: React.ReactElement) => {
  mountBase(<FluentProvider theme={teamsLightTheme}>{element}</FluentProvider>);
};

const hoverTrigger = () => {
  cy.get('body').realHover({ position: 'bottomRight' });
  cy.get('#trigger').realHover();
};

describe('Tooltip', () => {
  describe('overflow behavior (regression: #32882)', () => {
    it('hides and restores the tooltip when its trigger scrolls out of view', () => {
      mount(
        <div
          id="scroll-container"
          style={{
            height: '100px',
            width: '200px',
            overflow: 'hidden scroll',
            position: 'relative',
          }}
        >
          <div style={{ height: '400px', paddingTop: '8px' }}>
            <Tooltip content="Overflow tooltip" relationship="label">
              <Button id="trigger">Hover me</Button>
            </Tooltip>
          </div>
        </div>,
      );

      hoverTrigger();

      cy.get('[role="tooltip"]')
        .should('be.visible')
        .then($tooltip => {
          cy.get('#scroll-container').scrollTo(0, 300);
          cy.wrap($tooltip).should('not.be.visible');

          cy.get('#scroll-container').scrollTo(0, 0);
          cy.wrap($tooltip).should('be.visible');
        });
    });

    it('keeps partially clipped triggers visible and hides only after full clipping', () => {
      mount(
        <div id="scroll-container" style={{ height: '100px', overflow: 'auto', position: 'relative' }}>
          <div style={{ height: '400px', paddingTop: '8px' }}>
            <Tooltip content="Partially clipped trigger" relationship="label" visible>
              <Button id="trigger">Trigger</Button>
            </Tooltip>
          </div>
        </div>,
      );

      cy.get('[role="tooltip"]')
        .should('be.visible')
        .then($tooltip => {
          cy.get('#scroll-container').scrollTo(0, 20);
          cy.get('#trigger').should($trigger => {
            const triggerRect = $trigger[0].getBoundingClientRect();
            const containerRect = $trigger[0].closest('#scroll-container')!.getBoundingClientRect();

            expect(triggerRect.top).to.be.lessThan(containerRect.top);
            expect(triggerRect.bottom).to.be.greaterThan(containerRect.top);
          });
          cy.wrap($tooltip).should('be.visible');

          cy.get('#scroll-container').scrollTo(0, 300);
          cy.wrap($tooltip).should('not.be.visible');
          cy.get('#scroll-container').scrollTo(0, 0);
          cy.wrap($tooltip).should('be.visible');
        });
    });
  });

  describe('viewport boundaries', () => {
    [
      { position: 'above' as const, top: 0, left: 300 },
      { position: 'below' as const, bottom: 0, left: 300 },
      { position: 'before' as const, top: 200, left: 0 },
      { position: 'after' as const, top: 200, right: 0 },
    ].forEach(({ position, ...style }) => {
      it(`keeps the tooltip in view at the ${position} viewport edge`, () => {
        cy.viewport(800, 600);
        mount(
          <div style={{ position: 'fixed', ...style }}>
            <Tooltip content="Viewport tooltip" relationship="label" visible positioning={position}>
              <Button id="trigger">Trigger</Button>
            </Tooltip>
          </div>,
        );

        cy.get('[role="tooltip"]')
          .should($tooltip => expect($tooltip).to.have.attr('data-popper-placement'))
          .should('be.visible')
          .should($tooltip => {
            const rect = $tooltip[0].getBoundingClientRect();

            expect(rect.top).to.be.at.least(0);
            expect(rect.left).to.be.at.least(0);
            expect(rect.bottom).to.be.at.most(600);
            expect(rect.right).to.be.at.most(800);
          });
      });
    });

    it('does not hide escaped content for a visible trigger with a pinned large offset', () => {
      const Example = () => {
        const [offset, setOffset] = React.useState(1000);

        return (
          <>
            <Button onClick={() => setOffset(4)}>Reset offset</Button>
            <div style={{ position: 'fixed', top: '200px', left: '300px' }}>
              <Tooltip content="Offset tooltip" relationship="label" visible positioning={{ pinned: true, offset }}>
                <Button id="trigger">Trigger</Button>
              </Tooltip>
            </div>
          </>
        );
      };

      cy.viewport(800, 600);
      mount(<Example />);

      cy.get('#trigger').should('be.visible');
      cy.get('[role="tooltip"]')
        .should($tooltip => {
          expect($tooltip).to.have.attr('data-popper-escaped');
          expect($tooltip).not.to.have.attr('data-popper-reference-hidden');
          expect($tooltip.css('visibility')).to.equal('visible');
          expect($tooltip[0].getBoundingClientRect().bottom).to.be.lessThan(0);
        })
        .then($tooltip => {
          cy.contains('button', 'Reset offset').click();
          cy.wrap($tooltip).should($element => {
            expect($element).not.to.have.attr('data-popper-escaped');
            expect($element).to.be.visible;
          });
        });
    });

    it('does not hide oversized content while its trigger remains visible', () => {
      cy.viewport(800, 600);
      mount(
        <div style={{ position: 'fixed', top: '200px', left: '300px' }}>
          <Tooltip
            content={{ children: 'Oversized tooltip', style: { width: '1000px', height: '800px', maxWidth: 'none' } }}
            relationship="label"
            visible
          >
            <Button id="trigger">Trigger</Button>
          </Tooltip>
        </div>,
      );

      cy.get('#trigger').should('be.visible');
      cy.get('[role="tooltip"]')
        .should($tooltip => expect($tooltip).to.have.attr('data-popper-placement'))
        .should('be.visible')
        .should($tooltip => {
          const rect = $tooltip[0].getBoundingClientRect();

          expect(rect.width).to.be.greaterThan(800);
          expect(rect.height).to.be.greaterThan(600);
        });
    });
  });

  // Verifies the fix for regression reported in https://github.com/microsoft/fluentui/issues/36604
  describe('static non-scrolling overflow:hidden container', () => {
    it('still shows the tooltip when its trigger sits in a tightly-fitted overflow:hidden container', () => {
      mount(
        <div style={{ overflow: 'hidden', display: 'flex' }}>
          <Tooltip content="I should still appear" relationship="label">
            <Button id="trigger">Hover me</Button>
          </Tooltip>
        </div>,
      );

      hoverTrigger();

      cy.get('[role="tooltip"]').should('be.visible').and('have.text', 'I should still appear');
    });

    it('still hides the tooltip when the trigger itself is clipped', () => {
      mount(
        <div style={{ height: '40px', overflow: 'hidden', position: 'relative' }}>
          <div style={{ position: 'absolute', top: '100px' }}>
            <Tooltip content="Clipped trigger" relationship="label" visible>
              <Button id="trigger">Hover me</Button>
            </Tooltip>
          </div>
        </div>,
      );

      cy.get('[role="tooltip"]').should('not.be.visible');
    });

    it('respects overflow clipping through a fixed-position containing block', () => {
      mount(
        <div style={{ height: '40px', overflow: 'hidden', position: 'relative', transform: 'translateZ(0)' }}>
          <div style={{ position: 'fixed', top: '100px' }}>
            <Tooltip content="Fixed clipped trigger" relationship="label" visible>
              <Button id="trigger">Hover me</Button>
            </Tooltip>
          </div>
        </div>,
      );

      cy.get('[role="tooltip"]').should('not.be.visible');
    });

    it('does not clip a fixed-position trigger through a non-containing scroll ancestor', () => {
      mount(
        <div style={{ height: '40px', overflow: 'auto' }}>
          <div style={{ height: '300px' }}>
            <div style={{ position: 'fixed', top: '100px' }}>
              <Tooltip content="Fixed visible trigger" relationship="label" visible>
                <Button id="trigger">Hover me</Button>
              </Tooltip>
            </div>
          </div>
        </div>,
      );

      cy.get('[role="tooltip"]').should('be.visible');
    });

    it('re-evaluates clipping ancestors after overflow styles change', () => {
      mount(
        <div id="dynamic-overflow-container">
          <div style={{ height: '300px' }}>
            <Tooltip content="Dynamic overflow" relationship="label" visible>
              <Button id="trigger">Hover me</Button>
            </Tooltip>
          </div>
        </div>,
      );

      cy.get('[role="tooltip"]')
        .should('be.visible')
        .then($tooltip => {
          cy.get('#dynamic-overflow-container').invoke('attr', 'style', 'height: 40px; overflow: auto');
          cy.get('#dynamic-overflow-container').scrollTo(0, 200);
          cy.window().trigger('resize');
          cy.wrap($tooltip).should('not.be.visible');

          cy.get('#dynamic-overflow-container').scrollTo(0, 0);
          cy.get('#dynamic-overflow-container').invoke('attr', 'style', 'overflow: visible');
          cy.window().trigger('resize');
          cy.wrap($tooltip).should('be.visible');
        });
    });
  });

  describe('nested scrollable ancestors', () => {
    it('hides the tooltip when the outer scroll parent clips its trigger', () => {
      mount(
        <div
          id="outer-scroll-container"
          style={{
            height: '100px',
            width: '200px',
            overflow: 'hidden scroll',
            position: 'relative',
          }}
        >
          <div style={{ height: '400px', paddingTop: '8px' }}>
            <div id="inner-scroll-container" style={{ height: '200px', overflow: 'hidden scroll' }}>
              <div style={{ height: '400px' }}>
                <div style={{ overflow: 'hidden', display: 'flex' }}>
                  <Tooltip content="Nested tooltip" relationship="label">
                    <Button id="trigger">Hover me</Button>
                  </Tooltip>
                </div>
              </div>
            </div>
          </div>
        </div>,
      );

      hoverTrigger();

      cy.get('[role="tooltip"]').should('be.visible');
      cy.get('#outer-scroll-container').scrollTo(0, 300);
      cy.get('[role="tooltip"]').should('not.be.visible');
      cy.get('#outer-scroll-container').scrollTo(0, 0);
      cy.get('[role="tooltip"]').should('be.visible');
    });

    it('hides when an inner scroll moves the trigger outside an outer clipping ancestor', () => {
      mount(
        <div id="outer-clip-container" style={{ height: '100px', width: '200px', overflow: 'hidden' }}>
          <div
            id="inner-scroll-container"
            style={{ height: '200px', overflow: 'auto', position: 'relative', top: '-50px' }}
          >
            <div style={{ height: '400px', paddingTop: '100px' }}>
              <Tooltip content="Outer clipped tooltip" relationship="label" visible>
                <Button id="trigger">Hover me</Button>
              </Tooltip>
            </div>
          </div>
        </div>,
      );

      cy.get('[role="tooltip"]')
        .should('be.visible')
        .then($tooltip => {
          cy.get('#inner-scroll-container').scrollTo(0, 99);
          cy.get('#outer-clip-container').then($outer => {
            cy.get('#inner-scroll-container').then($inner => {
              cy.get('#trigger').then($trigger => {
                const triggerRect = $trigger[0].getBoundingClientRect();
                const innerRect = $inner[0].getBoundingClientRect();
                const outerRect = $outer[0].getBoundingClientRect();

                expect(triggerRect.top).to.be.at.least(innerRect.top);
                expect(triggerRect.bottom).to.be.at.most(innerRect.bottom);
                expect(triggerRect.bottom).to.be.at.most(outerRect.top);
              });
            });
          });
          cy.wrap($tooltip).should('not.be.visible');

          cy.get('#inner-scroll-container').scrollTo(0, 0);
          cy.wrap($tooltip).should('be.visible');
        });
    });
  });

  // Regression for https://github.com/microsoft/fluentui/issues/37454
  describe('controlled tooltip', () => {
    const hideDelay = 377;
    let originalSetTimeout: typeof window.setTimeout | undefined;

    afterEach(() => {
      if (originalSetTimeout) {
        window.setTimeout = originalSetTimeout;
        originalSetTimeout = undefined;
      }
    });

    const dispatchPointerOver = () => {
      document.getElementById('trigger')?.dispatchEvent(
        new PointerEvent('pointerover', {
          bubbles: true,
          cancelable: true,
          composed: true,
          relatedTarget: document.body,
          pointerType: 'mouse',
          isPrimary: true,
        }),
      );
    };

    // The tooltip reads window.setTimeout when it renders. The wrapper runs the callback of the next hide timer,
    // then brings the pointer back to the trigger: in the same task, or after the given time.
    const wrapNextHideTimer = (comeBackAfterMs: number) => {
      const progress = { armed: false, hideTimerRan: false };
      originalSetTimeout = window.setTimeout;
      const nativeSetTimeout = window.setTimeout.bind(window) as unknown as (
        handler: () => void,
        timeout?: number,
      ) => number;

      window.setTimeout = ((handler: () => void, timeout?: number) => {
        if (!progress.armed || timeout !== hideDelay) {
          return nativeSetTimeout(handler, timeout);
        }

        progress.armed = false;
        return nativeSetTimeout(() => {
          handler();
          progress.hideTimerRan = true;
          if (comeBackAfterMs === 0) {
            dispatchPointerOver();
          } else {
            nativeSetTimeout(dispatchPointerOver, comeBackAfterMs);
          }
        }, timeout);
      }) as unknown as typeof window.setTimeout;

      return progress;
    };

    const ControlledTooltip = (props: {
      onVisibleChange: (visible: boolean) => void;
      showDelay?: number;
    }): React.ReactElement => {
      const [visible, setVisible] = React.useState(false);

      return (
        <>
          <Tooltip
            content="Controlled tooltip"
            relationship="description"
            visible={visible}
            showDelay={props.showDelay}
            hideDelay={hideDelay}
            onVisibleChange={(_, data) => {
              props.onVisibleChange(data.visible);
              setVisible(data.visible);
            }}
          >
            <Button id="trigger">Trigger</Button>
          </Tooltip>
          <Button id="parent-show" onClick={() => setVisible(true)}>
            Show
          </Button>
          <Button id="parent-hide" onClick={() => setVisible(false)}>
            Hide
          </Button>
        </>
      );
    };

    const leaveAndComeBack = (comeBackAfterMs: number) => {
      const visibleChanges: boolean[] = [];
      const progress = wrapNextHideTimer(comeBackAfterMs);

      mount(<ControlledTooltip onVisibleChange={visible => visibleChanges.push(visible)} />);

      hoverTrigger();
      cy.get('[role="tooltip"]').should('be.visible');
      cy.wrap(visibleChanges).should('deep.equal', [true]);

      cy.then(() => {
        progress.armed = true;
      });
      cy.get('body').realHover({ position: 'bottomRight' });
      cy.wrap(progress).its('hideTimerRan').should('eq', true);

      // The tooltip asked to show again after its hide, and it is visible after that
      cy.wrap(visibleChanges).should('deep.equal', [true, false, true]);
      cy.get('[role="tooltip"]').should('be.visible');
    };

    it('shows the tooltip again when the pointer comes back 60ms after the hide timer fires', () => {
      leaveAndComeBack(60);
    });

    it('shows the tooltip again when the pointer comes back in the same task as the hide request', () => {
      leaveAndComeBack(0);
    });

    // The pointer enters the trigger of the visible tooltip again, and the parent hides the tooltip 30ms later.
    // Timers run in the order of their delays, so a 0ms show request runs before the parent hides the tooltip, and a
    // show request that waits for the show delay would run after it.
    const parentHideShowDelay = 100;
    const enterAgainThenParentHides = () => {
      const parentHidesAfterMs = 30;
      const progress = { showDelayPassed: false };

      cy.then(() => {
        dispatchPointerOver();
        window.setTimeout(() => document.getElementById('parent-hide')?.click(), parentHidesAfterMs);
        window.setTimeout(() => {
          progress.showDelayPassed = true;
        }, parentHidesAfterMs + parentHideShowDelay + 100);
      });
      cy.wrap(progress).its('showDelayPassed').should('eq', true);
    };

    it('stays hidden when its parent hides it after the trigger of the visible tooltip is entered again', () => {
      const visibleChanges: boolean[] = [];

      mount(
        <ControlledTooltip showDelay={parentHideShowDelay} onVisibleChange={visible => visibleChanges.push(visible)} />,
      );

      // The tooltip is visible and has not asked to hide
      hoverTrigger();
      cy.get('[role="tooltip"]').should('be.visible');
      cy.wrap(visibleChanges).should('deep.equal', [true]);

      enterAgainThenParentHides();

      // No show request was left to run after the parent hid the tooltip
      cy.wrap(visibleChanges).should('deep.equal', [true]);
      cy.get('[role="tooltip"]').should('not.be.visible');
    });

    it('stays hidden when its parent shows it after a hide and hides it after the trigger is entered', () => {
      const visibleChanges: boolean[] = [];

      mount(
        <ControlledTooltip showDelay={parentHideShowDelay} onVisibleChange={visible => visibleChanges.push(visible)} />,
      );

      // The tooltip shows and hides once, so its last request was to hide, and that hide is rendered
      hoverTrigger();
      cy.get('[role="tooltip"]').should('be.visible');
      cy.get('body').realHover({ position: 'bottomRight' });
      cy.get('[role="tooltip"]').should('not.be.visible');
      cy.wrap(visibleChanges).should('deep.equal', [true, false]);

      // The parent shows the tooltip on its own
      cy.then(() => {
        document.getElementById('parent-show')?.click();
      });
      cy.get('[role="tooltip"]').should('be.visible');

      enterAgainThenParentHides();

      // No show request was left to run after the parent hid the tooltip
      cy.wrap(visibleChanges).should('deep.equal', [true, false]);
      cy.get('[role="tooltip"]').should('not.be.visible');
    });
  });

  describe('tooltips sharing the visibility context', () => {
    it('shows another tooltip at once while one tooltip is visible', () => {
      mount(
        <>
          <Tooltip content="First tooltip" relationship="description" showDelay={0}>
            <Button id="trigger">First</Button>
          </Tooltip>
          <Tooltip content="Second tooltip" relationship="description" showDelay={60000}>
            <Button id="second-trigger">Second</Button>
          </Tooltip>
        </>,
      );

      hoverTrigger();
      cy.contains('[role="tooltip"]', 'First tooltip').should('be.visible');

      // The second show delay is far longer than the command timeout, so the second tooltip can only show through
      // the 0ms delay for a tooltip that comes after another visible one
      cy.get('#second-trigger').realHover();
      cy.contains('[role="tooltip"]', 'Second tooltip').should('be.visible');
      cy.contains('[role="tooltip"]', 'First tooltip').should('not.be.visible');
    });
  });
});
