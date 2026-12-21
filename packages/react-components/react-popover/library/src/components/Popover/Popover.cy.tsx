import * as React from 'react';
import { mount as mountBase } from '@fluentui/scripts-cypress';

import { FluentProvider } from '@fluentui/react-provider';
import { teamsLightTheme } from '@fluentui/react-theme';

import { Popover, PopoverTrigger, PopoverSurface } from '@fluentui/react-popover';
import { Menu, MenuTrigger, MenuPopover, MenuList, MenuItem } from '@fluentui/react-menu';
import { getShadowDOMAPI } from 'tabster';
import type { PopoverProps } from '@fluentui/react-popover';
import type { JSXElement } from '@fluentui/react-utilities';
const mount = (element: JSXElement) => {
  mountBase(<FluentProvider theme={teamsLightTheme}>{element}</FluentProvider>);
};

const popoverTriggerSelector = '[aria-expanded]';
const popoverContentSelector = '[role="group"]';
const popoverInteractiveContentSelector = '[role="dialog"]';

// Checks that the element is in view in each of the scroll containers.
const expectInView = (element: Element, scrollContainers: Element[]) => {
  const rect = element.getBoundingClientRect();
  for (const scrollContainer of scrollContainers) {
    const containerRect = scrollContainer.getBoundingClientRect();
    expect(rect.top).to.be.at.least(containerRect.top);
    expect(rect.bottom).to.be.at.most(containerRect.bottom);
  }
};

describe('Popover', () => {
  describe('with smooth scrolling in the popover', () => {
    it('scrolls to the element in a closed shadow root when the popover and its container scroll smoothly', () => {
      // A scroll from script cannot reach the button in the closed shadow root, so the browser's own focus scroll has
      // to show it, while the container keeps its scroll position.
      let delegatedButton: HTMLButtonElement | undefined;
      const attachClosedDelegatingShadowRoot = (host: HTMLDivElement | null) => {
        if (!host || delegatedButton) {
          return;
        }
        const doc = host.ownerDocument;
        const spacer = doc.createElement('div');
        spacer.style.height = '200px';
        delegatedButton = doc.createElement('button');
        delegatedButton.textContent = 'Popover button';
        host.attachShadow({ mode: 'closed', delegatesFocus: true }).append(spacer, delegatedButton);
      };

      mount(
        <div
          id="scrolled-container"
          style={{ height: '200px', overflowY: 'auto', scale: '1', scrollBehavior: 'smooth' }}
        >
          <div style={{ height: '600px' }} />
          <Popover inline trapFocus>
            <PopoverTrigger disableButtonEnhancement>
              <button id="scrolled-trigger">Open popover</button>
            </PopoverTrigger>
            <PopoverSurface
              id="scrolled-surface"
              aria-label="Details"
              style={{ maxHeight: '100px', overflowY: 'auto', scrollBehavior: 'smooth' }}
            >
              <div style={{ height: '300px' }}>Details</div>
              <div id="scrolled-host" tabIndex={0} ref={attachClosedDelegatingShadowRoot} />
            </PopoverSurface>
          </Popover>
        </div>,
      );
      cy.get('#scrolled-container').then($container => {
        $container[0].scrollTo({ top: $container[0].scrollHeight, behavior: 'instant' });
      });
      cy.get('#scrolled-trigger').focus();
      cy.get('#scrolled-container')
        .invoke('scrollTop')
        .then(scrollTop => {
          expect(scrollTop).to.be.greaterThan(0);
          cy.get('#scrolled-trigger').realPress('Enter');
          cy.get('#scrolled-host').should('be.focused');
          // The focus call scrolls the popover at once, also with smooth scrolling, so the button is in view as soon as
          // it has the focus.
          cy.get('#scrolled-surface').then($surface => {
            const surfaceRect = $surface[0].getBoundingClientRect();
            const buttonRect = (delegatedButton as HTMLButtonElement).getBoundingClientRect();
            expect(delegatedButton?.matches(':focus')).to.equal(true);
            expect(buttonRect.top).to.be.at.least(surfaceRect.top);
            expect(buttonRect.bottom).to.be.at.most(surfaceRect.bottom);
          });
          cy.get('#scrolled-container').invoke('scrollTop').should('equal', scrollTop);
        });
    });

    it('scrolls nested scroll containers with smooth scrolling to its first focusable element', () => {
      // The popover is inline. In the default portal, a popover with `trapFocus` leaves `aria-hidden` on the Cypress
      // mount root, and an inline popover in a later test then gets no first focus.
      mount(
        <Popover inline trapFocus>
          <PopoverTrigger disableButtonEnhancement>
            <button id="smooth-trigger">Open popover</button>
          </PopoverTrigger>
          <PopoverSurface
            id="smooth-surface"
            aria-label="Details"
            style={{ maxHeight: '100px', overflowY: 'auto', scrollBehavior: 'smooth' }}
          >
            <div style={{ height: '300px' }}>Details</div>
            <div id="smooth-scroll-container" style={{ height: '50px', overflowY: 'auto', scrollBehavior: 'smooth' }}>
              <div style={{ height: '200px' }} />
              <button id="smooth-button">Popover button</button>
            </div>
            <div style={{ height: '300px' }} />
          </PopoverSurface>
        </Popover>,
      );
      cy.get('#smooth-trigger').focus().realPress('Enter');
      cy.get('#smooth-button').should('be.focused');
      // The focus call scrolls the popover and the scroll container at once, also with smooth scrolling, so the button
      // is in view as soon as it has the focus.
      cy.get('#smooth-surface').then($surface => {
        const scrollContainer = $surface.find('#smooth-scroll-container')[0];
        expect(scrollContainer.scrollTop).to.be.greaterThan(0);
        expectInView($surface.find('#smooth-button')[0], [scrollContainer, $surface[0]]);
      });
    });
  });

  ['uncontrolled', 'controlled'].forEach(scenario => {
    const UncontrolledExample = () => (
      <Popover>
        <PopoverTrigger disableButtonEnhancement>
          <button>Trigger</button>
        </PopoverTrigger>
        <PopoverSurface>This is a popover</PopoverSurface>
      </Popover>
    );

    const ControlledExample = () => {
      const [open, setOpen] = React.useState(false);

      return (
        <Popover open={open} onOpenChange={(e, data) => setOpen(data.open)}>
          <PopoverTrigger disableButtonEnhancement>
            <button>Trigger</button>
          </PopoverTrigger>
          <PopoverSurface>This is a popover</PopoverSurface>
        </Popover>
      );
    };

    describe(scenario, () => {
      const Example = scenario === 'controlled' ? ControlledExample : UncontrolledExample;

      beforeEach(() => {
        mount(<Example />);
        cy.get('body').click('bottomRight');
      });

      it('should open when clicked', () => {
        cy.get(popoverTriggerSelector).click().get(popoverContentSelector).should('be.visible');
      });

      (['{enter}', 'Space'] as const).forEach((key: '{enter}' | 'Space') => {
        it(`should open with ${key}`, () => {
          cy.get(popoverTriggerSelector).focus().realPress(key);

          cy.get(popoverContentSelector).should('be.visible');
        });
      });

      it('should dismiss on click outside', () => {
        cy.get(popoverTriggerSelector)
          .click()
          .get('body')
          .click('bottomRight')
          .get(popoverContentSelector)
          .should('not.exist');
      });

      it('should dismiss on Escape keydown', () => {
        cy.get(popoverTriggerSelector).click().realPress('Escape');
        cy.get(popoverContentSelector).should('not.exist');
      });

      it('should keep open state on scroll outside', () => {
        cy.get(popoverTriggerSelector).click().get(popoverContentSelector).should('be.visible');
        cy.get('body').trigger('wheel').get(popoverContentSelector).should('be.visible');
      });
    });
  });

  describe('Open on hover', () => {
    beforeEach(() => {
      mount(
        <Popover openOnHover>
          <PopoverTrigger disableButtonEnhancement>
            <button>Trigger</button>
          </PopoverTrigger>
          <PopoverSurface>This is a popover</PopoverSurface>
        </Popover>,
      );
      cy.get('body').click('bottomRight');
    });

    it('should open on hover, and keep open on mouse move to content', () => {
      cy.get(popoverTriggerSelector).trigger('mouseover').get(popoverContentSelector).should('be.visible');
      cy.get(popoverContentSelector).trigger('mouseover').get(popoverContentSelector).should('be.visible');
    });
  });

  describe('With custom trigger', () => {
    const CustomTrigger = React.forwardRef<HTMLButtonElement, {}>((props, ref) => {
      return (
        <button {...props} ref={ref}>
          Custom Trigger
        </button>
      );
    });

    it('should dismiss on click outside', () => {
      mount(
        <Popover>
          <PopoverTrigger disableButtonEnhancement>
            <CustomTrigger />
          </PopoverTrigger>
          <PopoverSurface>This is a popover</PopoverSurface>
        </Popover>,
      );
      cy.get(popoverTriggerSelector).get('body').click('bottomRight').get(popoverContentSelector).should('not.exist');
    });
  });

  describe('Context popover', () => {
    beforeEach(() => {
      mount(
        <Popover openOnContext>
          <PopoverTrigger disableButtonEnhancement>
            <button>Trigger</button>
          </PopoverTrigger>
          <PopoverSurface>This is a popover</PopoverSurface>
        </Popover>,
      );
      cy.get('body').click('bottomRight');
    });

    it('should open when right clicked', () => {
      cy.get(popoverTriggerSelector).rightclick().get(popoverContentSelector).should('be.visible');
    });

    it('should dismiss on scroll outside', () => {
      cy.get(popoverTriggerSelector)
        .rightclick()
        .get('body')
        .trigger('wheel')
        .get(popoverContentSelector)
        .should('not.exist');
    });
  });

  describe('popover with closeOnScroll', () => {
    beforeEach(() => {
      mount(
        <Popover closeOnScroll>
          <PopoverTrigger disableButtonEnhancement>
            <button>Trigger</button>
          </PopoverTrigger>
          <PopoverSurface>This is a popover</PopoverSurface>
        </Popover>,
      );
      cy.get('body').click('bottomRight');
    });

    it('should dismiss on scroll outside', () => {
      cy.get(popoverTriggerSelector).click().get(popoverContentSelector).should('be.visible');
      cy.get('body').trigger('wheel').get(popoverContentSelector).should('not.exist');
    });
  });

  describe('in a scrolled container', () => {
    // A computed `scale` makes the container the containing block of fixed-position descendants, as the open motion
    // of a DialogSurface does. Until it is positioned, a menu or popover mounted in the container starts at the top
    // of the scrolled content.
    it('keeps the scroll position of the container when an inline popover opens and focuses its content', () => {
      mount(
        <div id="scrolled-container" style={{ height: '200px', overflowY: 'auto', scale: '1' }}>
          <div style={{ height: '600px' }} />
          <Popover inline trapFocus>
            <PopoverTrigger disableButtonEnhancement>
              <button id="scrolled-trigger">Open popover</button>
            </PopoverTrigger>
            <PopoverSurface aria-label="Details">
              <button id="scrolled-popover-button">Popover button</button>
            </PopoverSurface>
          </Popover>
        </div>,
      );
      cy.get('#scrolled-container').then($container => {
        $container[0].scrollTop = $container[0].scrollHeight;
      });
      cy.get('#scrolled-trigger').focus();
      cy.get('#scrolled-container')
        .invoke('scrollTop')
        .then(scrollTop => {
          expect(scrollTop).to.be.greaterThan(0);
          cy.get('#scrolled-trigger').realPress('Enter');
          cy.get('#scrolled-popover-button').should('be.focused');
          // A scroll caused by the focus happens at once. The wait also catches a later one.
          cy.wait(200);
          cy.get('#scrolled-container').invoke('scrollTop').should('equal', scrollTop);
        });
    });

    it('keeps the scroll position of a container with smooth scrolling when an inline popover opens', () => {
      mount(
        <div
          id="scrolled-container"
          style={{ height: '200px', overflowY: 'auto', scale: '1', scrollBehavior: 'smooth' }}
        >
          <div style={{ height: '600px' }} />
          <Popover inline trapFocus>
            <PopoverTrigger disableButtonEnhancement>
              <button id="scrolled-trigger">Open popover</button>
            </PopoverTrigger>
            <PopoverSurface aria-label="Details">
              <button id="scrolled-popover-button">Popover button</button>
            </PopoverSurface>
          </Popover>
        </div>,
      );
      cy.get('#scrolled-container').then($container => {
        $container[0].scrollTo({ top: $container[0].scrollHeight, behavior: 'instant' });
      });
      cy.get('#scrolled-trigger').focus();
      cy.get('#scrolled-container')
        .invoke('scrollTop')
        .then(scrollTop => {
          expect(scrollTop).to.be.greaterThan(0);
          cy.get('#scrolled-trigger').realPress('Enter');
          cy.get('#scrolled-popover-button').should('be.focused');
          // A smooth scroll takes several frames. The wait catches one that is under way.
          cy.wait(200);
          cy.get('#scrolled-container').invoke('scrollTop').should('equal', scrollTop);
          // Smooth scrolling is only turned off for the focus call, and the inline style is back as it was.
          cy.get('#scrolled-container').should($container => {
            expect($container[0].style.getPropertyValue('scroll-behavior')).to.equal('smooth');
            expect($container[0].style.getPropertyPriority('scroll-behavior')).to.equal('');
          });
        });
    });

    it('leaves no inline style on a container whose smooth scrolling comes from a style sheet', () => {
      mount(
        <>
          <style>{'#scrolled-container { height: 200px; overflow-y: auto; scale: 1; scroll-behavior: smooth; }'}</style>
          <div id="scrolled-container">
            <div style={{ height: '600px' }} />
            <Popover inline trapFocus>
              <PopoverTrigger disableButtonEnhancement>
                <button id="scrolled-trigger">Open popover</button>
              </PopoverTrigger>
              <PopoverSurface aria-label="Details">
                <button id="scrolled-popover-button">Popover button</button>
              </PopoverSurface>
            </Popover>
          </div>
        </>,
      );
      cy.get('#scrolled-container').then($container => {
        $container[0].scrollTo({ top: $container[0].scrollHeight, behavior: 'instant' });
      });
      cy.get('#scrolled-trigger').focus();
      cy.get('#scrolled-container')
        .invoke('scrollTop')
        .then(scrollTop => {
          expect(scrollTop).to.be.greaterThan(0);
          cy.get('#scrolled-trigger').realPress('Enter');
          cy.get('#scrolled-popover-button').should('be.focused');
          // A smooth scroll takes several frames. The wait catches one that is under way.
          cy.wait(200);
          cy.get('#scrolled-container').invoke('scrollTop').should('equal', scrollTop);
          // The container had no `style` attribute, and it has none after the focus call.
          cy.get('#scrolled-container').should($container => {
            expect($container[0].hasAttribute('style')).to.equal(false);
          });
        });
    });

    it('keeps the scroll behavior that a focus handler sets while the popover gives its first focus', () => {
      const HandlerPopover = () => {
        const surfaceRef = React.useRef<HTMLDivElement>(null);

        return (
          <Popover inline trapFocus>
            <PopoverTrigger disableButtonEnhancement>
              <button id="handler-trigger">Open popover</button>
            </PopoverTrigger>
            <PopoverSurface
              id="handler-surface"
              aria-label="Details"
              ref={surfaceRef}
              style={{ maxHeight: '100px', overflowY: 'auto', scrollBehavior: 'smooth' }}
            >
              <button
                id="handler-button"
                onFocus={() => surfaceRef.current?.style.setProperty('scroll-behavior', 'auto')}
              >
                Popover button
              </button>
            </PopoverSurface>
          </Popover>
        );
      };

      mount(<HandlerPopover />);
      cy.get('#handler-trigger').focus().realPress('Enter');
      cy.get('#handler-button').should('be.focused');
      cy.get('#handler-surface').then($surface => {
        expect($surface[0].style.getPropertyValue('scroll-behavior')).to.equal('auto');
        expect($surface[0].style.getPropertyPriority('scroll-behavior')).to.equal('');
      });
    });

    for (const { name, inline, scale } of [
      { name: 'an inline popover', inline: true, scale: '1' },
      { name: 'an inline popover in a scaled container', inline: true, scale: '0.5' },
      { name: 'a popover in the default portal', inline: false, scale: '1' },
    ]) {
      it(`scrolls ${name} with its own scroll to its first focusable element, and nothing outside the popover`, () => {
        mount(
          <div id="scrolled-container" style={{ height: '200px', overflowY: 'auto', scale }}>
            <div style={{ height: '600px' }} />
            <Popover inline={inline} trapFocus>
              <PopoverTrigger disableButtonEnhancement>
                <button id="scrolled-trigger">Open popover</button>
              </PopoverTrigger>
              <PopoverSurface
                id="scrolled-surface"
                aria-label="Details"
                style={{ maxHeight: '100px', overflowY: 'auto' }}
              >
                <div style={{ height: '300px' }}>Details</div>
                <button id="scrolled-popover-button">Popover button</button>
              </PopoverSurface>
            </Popover>
          </div>,
        );
        cy.get('#scrolled-container').then($container => {
          $container[0].scrollTop = $container[0].scrollHeight;
        });
        cy.get('#scrolled-trigger').focus();
        cy.get('#scrolled-container')
          .invoke('scrollTop')
          .then(scrollTop => {
            expect(scrollTop).to.be.greaterThan(0);
            cy.get('#scrolled-trigger').realPress('Enter');
            cy.get('#scrolled-popover-button').should('be.focused');
            cy.wait(200);
            cy.get('#scrolled-container').invoke('scrollTop').should('equal', scrollTop);
            cy.get('#scrolled-surface').then($surface => {
              const surfaceRect = $surface[0].getBoundingClientRect();
              const buttonRect = $surface.find('#scrolled-popover-button')[0].getBoundingClientRect();
              expect($surface[0].scrollTop).to.be.greaterThan(0);
              expect(buttonRect.top).to.be.at.least(surfaceRect.top);
              expect(buttonRect.bottom).to.be.at.most(surfaceRect.bottom);
            });
          });
      });
    }
  });

  describe('with scroll containers inside', () => {
    // The scroll containers that attachShadowScrollContainer made, by host, as a closed shadow root hides them.
    const shadowScrollContainers = new WeakMap<HTMLElement, HTMLElement>();

    // Gives the host a shadow root with a scroll container 50px high, which holds a 200px spacer and then `content`.
    const attachShadowScrollContainer = (
      host: HTMLElement | null,
      content: (doc: Document) => HTMLElement,
      mode: ShadowRootMode = 'open',
    ) => {
      if (!host || shadowScrollContainers.has(host)) {
        return;
      }
      const doc = host.ownerDocument;
      const scrollContainer = doc.createElement('div');
      scrollContainer.id = 'shadow-scroll-container';
      scrollContainer.style.height = '50px';
      scrollContainer.style.overflowY = 'auto';
      const spacer = doc.createElement('div');
      spacer.style.height = '200px';
      scrollContainer.append(spacer, content(doc));
      host.attachShadow({ mode }).append(scrollContainer);
      shadowScrollContainers.set(host, scrollContainer);
    };

    it('scrolls a scroll container in a shadow root to a first focusable element assigned to its slot', () => {
      mount(
        <Popover trapFocus>
          <PopoverTrigger disableButtonEnhancement>
            <button id="slot-trigger">Open popover</button>
          </PopoverTrigger>
          <PopoverSurface id="slot-surface" aria-label="Details" style={{ maxHeight: '100px', overflowY: 'auto' }}>
            <div style={{ height: '300px' }}>Details</div>
            <div id="slot-host" ref={host => attachShadowScrollContainer(host, doc => doc.createElement('slot'))}>
              <button id="slot-button">Popover button</button>
            </div>
          </PopoverSurface>
        </Popover>,
      );
      cy.get('#slot-trigger').focus().realPress('Enter');
      cy.get('#slot-button').should('be.focused');
      cy.get('#slot-surface').then($surface => {
        cy.get('#slot-host')
          .shadow()
          .find('#shadow-scroll-container')
          .then($scrollContainer => {
            expect($scrollContainer[0].scrollTop).to.be.greaterThan(0);
            expectInView($surface.find('#slot-button')[0], [$scrollContainer[0], $surface[0]]);
          });
      });
    });

    it('scrolls a scroll container in a closed shadow root to a first focusable element assigned to its slot', () => {
      mount(
        <Popover trapFocus>
          <PopoverTrigger disableButtonEnhancement>
            <button id="closed-trigger">Open popover</button>
          </PopoverTrigger>
          <PopoverSurface id="closed-surface" aria-label="Details" style={{ maxHeight: '100px', overflowY: 'auto' }}>
            <div style={{ height: '300px' }}>Details</div>
            <div
              id="closed-host"
              ref={host => attachShadowScrollContainer(host, doc => doc.createElement('slot'), 'closed')}
            >
              <button id="closed-button">Popover button</button>
            </div>
          </PopoverSurface>
        </Popover>,
      );
      cy.get('#closed-trigger').focus().realPress('Enter');
      cy.get('#closed-button').should('be.focused');
      cy.get('#closed-surface').then($surface => {
        const scrollContainer = shadowScrollContainers.get($surface.find('#closed-host')[0]);
        if (!scrollContainer) {
          throw new Error('The closed shadow root has no scroll container');
        }
        expect(scrollContainer.scrollTop).to.be.greaterThan(0);
        expectInView($surface.find('#closed-button')[0], [scrollContainer, $surface[0]]);
      });
    });

    it('keeps the scroll padding of the popover and the scroll margin of its first focusable element', () => {
      mount(
        <Popover trapFocus>
          <PopoverTrigger disableButtonEnhancement>
            <button id="padding-trigger">Open popover</button>
          </PopoverTrigger>
          <PopoverSurface
            id="padding-surface"
            aria-label="Details"
            style={{ maxHeight: '100px', overflowY: 'auto', padding: 0, scrollPaddingBottom: '40px' }}
          >
            <div style={{ height: '300px' }}>Details</div>
            <button id="padding-button" style={{ scrollMarginBottom: '10px' }}>
              Popover button
            </button>
            <div style={{ height: '100px' }} />
            <div id="padding-footer" style={{ position: 'sticky', bottom: 0, height: '40px', background: 'white' }}>
              Footer
            </div>
          </PopoverSurface>
        </Popover>,
      );
      cy.get('#padding-trigger').focus().realPress('Enter');
      cy.get('#padding-button').should('be.focused');
      cy.get('#padding-surface').then($surface => {
        const buttonRect = $surface.find('#padding-button')[0].getBoundingClientRect();
        const footerRect = $surface.find('#padding-footer')[0].getBoundingClientRect();
        expect($surface[0].scrollTop).to.be.greaterThan(0);
        expect(buttonRect.top).to.be.at.least($surface[0].getBoundingClientRect().top);
        // The 40px of scroll padding keep the button clear of the sticky footer, with its 10px of scroll margin.
        expect(buttonRect.bottom).to.be.at.most(footerRect.top - 10 + 1);
      });
    });

    it('scrolls the popover to show a scroll container whose first focusable element is taller than it', () => {
      mount(
        <Popover trapFocus>
          <PopoverTrigger disableButtonEnhancement>
            <button id="clipped-trigger">Open popover</button>
          </PopoverTrigger>
          <PopoverSurface id="clipped-surface" aria-label="Details" style={{ maxHeight: '100px', overflowY: 'auto' }}>
            <div style={{ height: '200px' }}>Details</div>
            <div
              id="clipped-scroll-container"
              style={{ height: '50px', overflowY: 'auto' }}
              ref={scrollContainer => {
                // Shows the end of the button before the popover gives the first focus.
                if (scrollContainer) {
                  scrollContainer.scrollTop = 100;
                }
              }}
            >
              <button id="clipped-button" style={{ display: 'block', height: '150px' }}>
                Popover button
              </button>
            </div>
            <div style={{ height: '200px' }} />
          </PopoverSurface>
        </Popover>,
      );
      cy.get('#clipped-trigger').focus().realPress('Enter');
      cy.get('#clipped-button').should('be.focused');
      cy.get('#clipped-surface').then($surface => {
        const scrollContainer = $surface.find('#clipped-scroll-container')[0];
        expect(scrollContainer.scrollTop).to.be.closeTo(100, 1);
        expect($surface[0].scrollTop).to.be.greaterThan(0);
        expectInView(scrollContainer, [$surface[0]]);
      });
    });

    it('scrolls a scroll container with a negative scale to its first focusable element', () => {
      mount(
        <Popover trapFocus>
          <PopoverTrigger disableButtonEnhancement>
            <button id="flipped-trigger">Open popover</button>
          </PopoverTrigger>
          <PopoverSurface id="flipped-surface" aria-label="Details" style={{ maxHeight: '100px', overflowY: 'auto' }}>
            <div style={{ height: '300px' }}>Details</div>
            <div id="flipped-scroll-container" style={{ height: '50px', overflowY: 'auto', transform: 'scaleY(-1)' }}>
              <div style={{ height: '200px' }} />
              <button id="flipped-button">Popover button</button>
            </div>
          </PopoverSurface>
        </Popover>,
      );
      cy.get('#flipped-trigger').focus().realPress('Enter');
      cy.get('#flipped-button').should('be.focused');
      cy.get('#flipped-surface').then($surface => {
        const scrollContainer = $surface.find('#flipped-scroll-container')[0];
        expect(scrollContainer.scrollTop).to.be.greaterThan(0);
        expectInView($surface.find('#flipped-button')[0], [scrollContainer, $surface[0]]);
      });
    });

    it('scrolls to the element in a shadow root that a host with delegatesFocus gives the focus to', () => {
      // Tabster does not look into the shadow root here, so the host is the first focusable element of the popover.
      // Focusing it moves the focus to the button at the end of its shadow root, which is taller than the popover.
      const attachDelegatingShadowRoot = (host: HTMLDivElement | null) => {
        if (!host || host.shadowRoot) {
          return;
        }
        const doc = host.ownerDocument;
        const spacer = doc.createElement('div');
        spacer.style.height = '200px';
        const button = doc.createElement('button');
        button.id = 'delegating-button';
        button.textContent = 'Popover button';
        host.attachShadow({ mode: 'open', delegatesFocus: true }).append(spacer, button);
      };

      mount(
        <Popover trapFocus>
          <PopoverTrigger disableButtonEnhancement>
            <button id="delegating-trigger">Open popover</button>
          </PopoverTrigger>
          <PopoverSurface
            id="delegating-surface"
            aria-label="Details"
            style={{ maxHeight: '100px', overflowY: 'auto' }}
          >
            <div style={{ height: '300px' }}>Details</div>
            <div id="delegating-host" tabIndex={0} ref={attachDelegatingShadowRoot} />
          </PopoverSurface>
        </Popover>,
      );
      cy.get('#delegating-trigger').focus().realPress('Enter');
      cy.get('#delegating-host').should($host => {
        expect($host[0].shadowRoot?.activeElement?.id).to.equal('delegating-button');
      });
      cy.get('#delegating-surface').then($surface => {
        cy.get('#delegating-host')
          .shadow()
          .find('#delegating-button')
          .then($button => {
            expect($surface[0].scrollTop).to.be.greaterThan(0);
            expectInView($button[0], [$surface[0]]);
          });
      });
    });

    it('scrolls to the element in a closed shadow root that a host with delegatesFocus gives the focus to', () => {
      // A closed shadow root does not show which of its elements has the focus, so only the browser's own focus scroll
      // can show the button at the end of this one, which is taller than the popover.
      let delegatedButton: HTMLButtonElement | undefined;
      const attachClosedDelegatingShadowRoot = (host: HTMLDivElement | null) => {
        if (!host || delegatedButton) {
          return;
        }
        const doc = host.ownerDocument;
        const spacer = doc.createElement('div');
        spacer.style.height = '200px';
        delegatedButton = doc.createElement('button');
        delegatedButton.textContent = 'Popover button';
        host.attachShadow({ mode: 'closed', delegatesFocus: true }).append(spacer, delegatedButton);
      };

      mount(
        <Popover trapFocus>
          <PopoverTrigger disableButtonEnhancement>
            <button id="closed-delegating-trigger">Open popover</button>
          </PopoverTrigger>
          <PopoverSurface
            id="closed-delegating-surface"
            aria-label="Details"
            style={{ maxHeight: '100px', overflowY: 'auto' }}
          >
            <div style={{ height: '300px' }}>Details</div>
            <div id="closed-delegating-host" tabIndex={0} ref={attachClosedDelegatingShadowRoot} />
          </PopoverSurface>
        </Popover>,
      );
      cy.get('#closed-delegating-trigger').focus().realPress('Enter');
      cy.get('#closed-delegating-host').should('be.focused');
      cy.get('#closed-delegating-surface').should($surface => {
        expect(delegatedButton?.matches(':focus')).to.equal(true);
        expect($surface[0].scrollTop).to.be.greaterThan(0);
        expectInView(delegatedButton as HTMLButtonElement, [$surface[0]]);
      });
    });

    it('scrolls to the element that a focus handler of its first focusable element moves the focus to', () => {
      const ForwardingPopover = () => {
        const selectedRef = React.useRef<HTMLButtonElement>(null);

        return (
          <Popover trapFocus>
            <PopoverTrigger disableButtonEnhancement>
              <button id="forwarding-trigger">Open popover</button>
            </PopoverTrigger>
            <PopoverSurface
              id="forwarding-surface"
              aria-label="Details"
              style={{ maxHeight: '100px', overflowY: 'auto' }}
            >
              <button id="forwarding-first" onFocus={() => selectedRef.current?.focus()}>
                First
              </button>
              <div style={{ height: '300px' }}>Details</div>
              <button id="forwarding-selected" ref={selectedRef}>
                Selected
              </button>
            </PopoverSurface>
          </Popover>
        );
      };

      mount(<ForwardingPopover />);
      cy.get('#forwarding-trigger').focus().realPress('Enter');
      cy.get('#forwarding-selected').should('be.focused');
      // A scroll back to the first element happens at once. The wait also catches a later one.
      cy.wait(200);
      cy.get('#forwarding-surface').then($surface => {
        expect($surface[0].scrollTop).to.be.greaterThan(0);
        expectInView($surface.find('#forwarding-selected')[0], [$surface[0]]);
      });
    });

    describe('with the shadow DOM API of tabster', () => {
      type WindowWithTabsterShadowDOMAPI = Window & { __tabsterShadowDOMAPI?: ReturnType<typeof getShadowDOMAPI> };

      beforeEach(() => {
        cy.window().then(win => {
          (win as WindowWithTabsterShadowDOMAPI).__tabsterShadowDOMAPI = getShadowDOMAPI();
        });
      });

      afterEach(() => {
        cy.window().then(win => {
          delete (win as WindowWithTabsterShadowDOMAPI).__tabsterShadowDOMAPI;
        });
      });

      it('scrolls a scroll container in a shadow root to a first focusable element in it', () => {
        mount(
          <Popover trapFocus>
            <PopoverTrigger disableButtonEnhancement>
              <button id="shadow-trigger">Open popover</button>
            </PopoverTrigger>
            <PopoverSurface id="shadow-surface" aria-label="Details" style={{ maxHeight: '100px', overflowY: 'auto' }}>
              <div style={{ height: '300px' }}>Details</div>
              <div
                id="shadow-host"
                ref={host =>
                  attachShadowScrollContainer(host, doc => {
                    const button = doc.createElement('button');
                    button.id = 'shadow-button';
                    button.textContent = 'Popover button';
                    return button;
                  })
                }
              />
            </PopoverSurface>
          </Popover>,
        );
        cy.get('#shadow-trigger').focus().realPress('Enter');
        cy.get('#shadow-host').should($host => {
          expect($host[0].shadowRoot?.activeElement?.id).to.equal('shadow-button');
        });
        cy.get('#shadow-surface').then($surface => {
          cy.get('#shadow-host')
            .shadow()
            .find('#shadow-scroll-container')
            .then($scrollContainer => {
              expect($scrollContainer[0].scrollTop).to.be.greaterThan(0);
              expectInView($scrollContainer.find('#shadow-button')[0], [$scrollContainer[0], $surface[0]]);
            });
        });
      });
    });
  });

  describe('Nested', () => {
    const PopoverL1 = () => {
      const id = 'first';
      return (
        <Popover trapFocus>
          <PopoverTrigger disableButtonEnhancement>
            <button>First nested trigger</button>
          </PopoverTrigger>

          <PopoverSurface aria-labelledby={id}>
            <button>First nested button</button>
            <PopoverL2 />
            <PopoverL2 />
          </PopoverSurface>
        </Popover>
      );
    };

    const PopoverL2 = () => {
      const id = 'second';
      return (
        <Popover trapFocus>
          <PopoverTrigger disableButtonEnhancement>
            <button>Second nested trigger</button>
          </PopoverTrigger>

          <PopoverSurface aria-labelledby={id}>
            <button>Second nested button</button>
          </PopoverSurface>
        </Popover>
      );
    };

    const Example = () => {
      return (
        <Popover trapFocus>
          <PopoverTrigger disableButtonEnhancement>
            <button>Root trigger</button>
          </PopoverTrigger>

          <PopoverSurface>
            <button>Root button</button>
            <PopoverL1 />
          </PopoverSurface>
        </Popover>
      );
    };

    beforeEach(() => {
      mount(<Example />);
      // Open the whole stack of popovers
      cy.contains('Root').click().get('body').contains('First').click().get('body').contains('Second').first().click();
    });

    it('should trap focus with tab', () => {
      cy.focused().then(beforeFocused => {
        cy.focused().realPress('Tab');
        cy.realPress(['Shift', 'Tab']);
        cy.focused().then(afterFocused => {
          expect(beforeFocused[0]).eq(afterFocused[0]);
        });
      });
    });

    it('should trap focus with shift+tab', () => {
      cy.focused().then(beforeFocused => {
        cy.focused().realPress('Tab');
        cy.realPress(['Shift', 'Tab']);
        cy.focused().then(afterFocused => {
          expect(beforeFocused[0]).eq(afterFocused[0]);
        });
      });
    });

    it('should dismiss all nested popovers on outside click', () => {
      cy.get('body').click('bottomRight').get(popoverInteractiveContentSelector).should('not.exist');
    });

    it('should not dismiss when clicking on nested content', () => {
      cy.contains('Second nested button').click().get(popoverInteractiveContentSelector).should('have.length', 3);
    });

    it('should dismiss child popovers when clicking on parents', () => {
      cy.contains('First nested button')
        .click()
        .get(popoverInteractiveContentSelector)
        .should('have.length', 2)
        .contains('Root button')
        .click()
        .get(popoverInteractiveContentSelector)
        .should('have.length', 1);
    });

    it('should when opening a sibling popover, should dismiss other sibling popover', () => {
      const secondNestedTriggerSelector = 'button:contains(Second nested trigger)';

      cy.get(secondNestedTriggerSelector)
        .eq(1)
        .click()
        .get(popoverInteractiveContentSelector)
        .should('have.length', 3)
        .get(secondNestedTriggerSelector)
        .eq(0)
        .click()
        .get(popoverInteractiveContentSelector)
        .should('have.length', 3);
    });

    it('should dismiss each popover in the stack with Escape keydown', () => {
      cy.focused().realPress('Escape');
      cy.get(popoverInteractiveContentSelector).should('have.length', 2);
      cy.focused().realPress('Escape');
      cy.get(popoverInteractiveContentSelector).should('have.length', 1);
      cy.focused().realPress('Escape');
      cy.get(popoverInteractiveContentSelector).should('not.exist');
    });
  });

  describe('updating content', () => {
    const Example = () => {
      const [visible, setVisible] = React.useState(false);

      const changeContent = () => setVisible(true);
      const onOpenChange: PopoverProps['onOpenChange'] = (e, data) => {
        if (data.open === false) {
          setVisible(false);
        }
      };

      return (
        <Popover onOpenChange={onOpenChange}>
          <PopoverTrigger disableButtonEnhancement>
            <button>Popover trigger</button>
          </PopoverTrigger>

          <PopoverSurface>
            {visible ? (
              <div>The second panel</div>
            ) : (
              <div>
                <button onClick={changeContent}>Action</button>
              </div>
            )}
          </PopoverSurface>
        </Popover>
      );
    };

    it('should not close popover', () => {
      mount(<Example />);
      cy.get(popoverTriggerSelector)
        .click()
        .get(popoverContentSelector)
        .within(() => {
          cy.get('button').click();
        })
        .get(popoverContentSelector)
        .should('exist');
    });
  });

  describe('with inline prop', () => {
    it('should render PopoverSurface in DOM order', () => {
      mount(
        <>
          <div>
            <Popover inline>
              <PopoverTrigger disableButtonEnhancement>
                <button>Popover trigger</button>
              </PopoverTrigger>

              <PopoverSurface>This is a Popover</PopoverSurface>
            </Popover>
          </div>
          <div>Outside content</div>
        </>,
      );

      cy.get(popoverTriggerSelector)
        .click()
        .get(popoverContentSelector)
        .prev()
        .then(popoverSurfacePrev => {
          cy.get(popoverTriggerSelector).then(popoverTrigger => {
            expect(popoverTrigger[0]).eq(popoverSurfacePrev[0]);
          });
        });
    });

    describe('legacy focus trap behaviour', () => {
      it('Tab should not go to the window', () => {
        mount(
          <Popover trapFocus>
            <PopoverTrigger disableButtonEnhancement>
              <button>Popover trigger</button>
            </PopoverTrigger>

            <PopoverSurface>
              <button>One</button>
              <button>Two</button>
            </PopoverSurface>
          </Popover>,
        );

        cy.get(popoverTriggerSelector).focus().realPress('Enter');

        cy.contains('One').should('have.focus').realPress('Tab');
        cy.contains('Two').should('have.focus').realPress('Tab');
        cy.contains('One').should('have.focus').realPress(['Shift', 'Tab']);
        cy.contains('Two').should('have.focus');
      });

      it('should work as inertTrapFocus when set to false', () => {
        mount(
          <Popover
            // eslint-disable-next-line @typescript-eslint/no-deprecated
            legacyTrapFocus={false}
            trapFocus
          >
            <PopoverTrigger disableButtonEnhancement>
              <button>Popover trigger</button>
            </PopoverTrigger>

            <PopoverSurface>
              <button>One</button>
              <button>Two</button>
            </PopoverSurface>
          </Popover>,
        );

        cy.get(popoverTriggerSelector).focus().realPress('Enter');

        cy.contains('One').should('have.focus').realPress('Tab');
        cy.contains('Two').should('have.focus').realPress('Tab');
        cy.focused().should('not.exist');
      });
    });

    describe('inert focus trap behaviour', () => {
      it('Tab should go to the window', () => {
        mount(
          <Popover inertTrapFocus trapFocus>
            <PopoverTrigger disableButtonEnhancement>
              <button>Popover trigger</button>
            </PopoverTrigger>

            <PopoverSurface>
              <button>One</button>
              <button>Two</button>
            </PopoverSurface>
          </Popover>,
        );

        cy.get(popoverTriggerSelector).focus().realPress('Enter');

        cy.contains('One').should('have.focus').realPress('Tab');
        cy.contains('Two').should('have.focus').realPress('Tab');
        cy.focused().should('not.exist');
      });
    });

    describe('trap focus behaviour', () => {
      it('should focus on PopoverSurface when its tabIndex is a number', () => {
        mount(
          <Popover trapFocus>
            <PopoverTrigger disableButtonEnhancement>
              <button>Popover trigger</button>
            </PopoverTrigger>

            <PopoverSurface tabIndex={-1} id="popover-surface">
              <button>One</button>
              <button>Two</button>
            </PopoverSurface>
          </Popover>,
        );

        cy.get(popoverTriggerSelector).focus().realPress('Enter');

        cy.get('#popover-surface').should('have.focus').realPress('Tab');
        cy.contains('One').should('have.focus').realPress('Tab');
        cy.contains('Two').should('have.focus').realPress('Tab');
        cy.contains('One').should('have.focus').realPress(['Shift', 'Tab']);
        cy.contains('Two').should('have.focus');
      });
    });

    describe('close on focus escape', () => {
      it('should close when focus is programmatically moved outside', () => {
        mount(
          <>
            <button id="outside">Outside</button>
            <Popover trapFocus>
              <PopoverTrigger disableButtonEnhancement>
                <button>Popover trigger</button>
              </PopoverTrigger>
              <PopoverSurface>
                <button>Inside</button>
              </PopoverSurface>
            </Popover>
          </>,
        );

        cy.get(popoverTriggerSelector).click();
        cy.get(popoverInteractiveContentSelector).should('be.visible');
        cy.get('#outside').focus();
        cy.get(popoverInteractiveContentSelector).should('not.exist');
      });

      it('should close with inertTrapFocus when focus is programmatically moved outside', () => {
        mount(
          <>
            <button id="outside">Outside</button>
            <Popover trapFocus inertTrapFocus>
              <PopoverTrigger disableButtonEnhancement>
                <button>Popover trigger</button>
              </PopoverTrigger>
              <PopoverSurface>
                <button>Inside</button>
              </PopoverSurface>
            </Popover>
          </>,
        );

        cy.get(popoverTriggerSelector).click();
        cy.get(popoverInteractiveContentSelector).should('be.visible');
        cy.get('#outside').focus();
        cy.get(popoverInteractiveContentSelector).should('not.exist');
      });

      it('should not close without trapFocus when focus moves outside', () => {
        mount(
          <>
            <button id="outside">Outside</button>
            <Popover>
              <PopoverTrigger disableButtonEnhancement>
                <button>Popover trigger</button>
              </PopoverTrigger>
              <PopoverSurface>This is a popover</PopoverSurface>
            </Popover>
          </>,
        );

        cy.get(popoverTriggerSelector).click();
        cy.get(popoverContentSelector).should('be.visible');
        cy.get('#outside').focus();
        cy.get(popoverContentSelector).should('be.visible');
      });

      it('should not close when closeOnFocusOutside is false', () => {
        mount(
          <>
            <button id="outside">Outside</button>
            <Popover trapFocus {...({ closeOnFocusOutside: false } as unknown as PopoverProps)}>
              <PopoverTrigger disableButtonEnhancement>
                <button>Popover trigger</button>
              </PopoverTrigger>
              <PopoverSurface>
                <button>Inside</button>
              </PopoverSurface>
            </Popover>
          </>,
        );

        cy.get(popoverTriggerSelector).click();
        cy.get(popoverInteractiveContentSelector).should('be.visible');
        cy.get('#outside').focus();
        cy.get(popoverInteractiveContentSelector).should('be.visible');
      });

      it('should not close when focus moves outside but was never inside the popover', () => {
        const ControlledPopover = () => {
          const [open, setOpen] = React.useState(false);

          return (
            <>
              <input id="outside" aria-label="external input" />
              <button id="open-programmatically" onClick={() => setOpen(true)}>
                Open programmatically
              </button>
              <Popover
                open={open}
                onOpenChange={(_event, data) => setOpen(data.open)}
                trapFocus
                unstable_disableAutoFocus
              >
                <PopoverTrigger disableButtonEnhancement>
                  <button>Popover anchor</button>
                </PopoverTrigger>
                <PopoverSurface>
                  <button>Inside</button>
                </PopoverSurface>
              </Popover>
            </>
          );
        };

        mount(<ControlledPopover />);

        cy.get('#outside').focus();
        cy.get('#open-programmatically').click();
        cy.get(popoverInteractiveContentSelector).should('be.visible');
        cy.get('#outside').focus();
        cy.get(popoverInteractiveContentSelector).should('be.visible');
      });

      it('should close when autofocus is disabled but focus moves from inside to outside', () => {
        const ControlledPopover = () => {
          const [open, setOpen] = React.useState(false);

          return (
            <>
              <button id="outside">Outside</button>
              <button id="open-programmatically" onClick={() => setOpen(true)}>
                Open programmatically
              </button>
              <Popover
                open={open}
                onOpenChange={(_event, data) => setOpen(data.open)}
                trapFocus
                unstable_disableAutoFocus
              >
                <PopoverTrigger disableButtonEnhancement>
                  <button>Popover anchor</button>
                </PopoverTrigger>
                <PopoverSurface>
                  <button>Inside</button>
                </PopoverSurface>
              </Popover>
            </>
          );
        };

        mount(<ControlledPopover />);

        cy.get('#open-programmatically').click();
        cy.get(popoverInteractiveContentSelector).should('be.visible');
        cy.contains('Inside').focus();
        cy.get('#outside').focus();
        cy.get(popoverInteractiveContentSelector).should('not.exist');
      });

      it('should not close when focus moves to the trigger', () => {
        mount(
          <Popover trapFocus>
            <PopoverTrigger disableButtonEnhancement>
              <button>Popover trigger</button>
            </PopoverTrigger>
            <PopoverSurface>
              <button>Inside</button>
            </PopoverSurface>
          </Popover>,
        );

        cy.get(popoverTriggerSelector).click();
        cy.get(popoverInteractiveContentSelector).should('be.visible');
        cy.get(popoverTriggerSelector).focus();
        cy.get(popoverInteractiveContentSelector).should('be.visible');
      });
    });
  });

  describe('with Iframe', () => {
    const iframeContent = `<div id="iframecontent">
  <button>Hello World!</button>
</div>`;

    const ExampleFrame = () => {
      return <iframe title="frame" srcDoc={iframeContent} />;
    };

    it('should close when focus is on an external iframe', () => {
      mount(
        <>
          <ExampleFrame />
          <div />
          <Popover>
            <PopoverTrigger disableButtonEnhancement>
              <button>Popover trigger</button>
            </PopoverTrigger>

            <PopoverSurface>This is a popover</PopoverSurface>
          </Popover>
        </>,
      );

      cy.get(popoverTriggerSelector).click().get('iframe').focus().get(popoverContentSelector).should('not.exist');
    });

    it('should not close when focus is on an internal iframe', () => {
      mount(
        <>
          <Popover>
            <PopoverTrigger disableButtonEnhancement>
              <button>Popover trigger</button>
            </PopoverTrigger>

            <PopoverSurface>
              <ExampleFrame />
            </PopoverSurface>
          </Popover>
        </>,
      );

      cy.get(popoverTriggerSelector)
        .click()
        .get('iframe')
        .focus()
        // wait is generally bad practice but since the iframe focus
        // detection works through polling, set a value here where the
        // the event would definitely dispatch
        .wait(2000)
        .get(popoverContentSelector)
        .should('exist');
    });

    it('should not close when focus is on an internal iframe in a nested popover', () => {
      mount(
        <>
          <Popover>
            <PopoverTrigger disableButtonEnhancement>
              <button>First</button>
            </PopoverTrigger>

            <PopoverSurface>
              <Popover>
                <PopoverTrigger>
                  <button>Second</button>
                </PopoverTrigger>
                <PopoverSurface>
                  <ExampleFrame />
                </PopoverSurface>
              </Popover>
            </PopoverSurface>
          </Popover>
        </>,
      );

      cy.get(popoverTriggerSelector)
        .first()
        .click()
        .get(popoverTriggerSelector)
        .eq(1)
        .click()
        .get('iframe')
        .focus()
        // wait is generally bad practice but since the iframe focus
        // detection works through polling, set a value here where the
        // the event would definitely dispatch
        .wait(2000)
        .get(popoverContentSelector)
        .should('have.length', 2);
    });
  });

  describe('Without trapFocus', () => {
    it('should restore focus on close', () => {
      mount(
        <Popover>
          <PopoverTrigger>
            <button id="trigger">trigger</button>
          </PopoverTrigger>
          <PopoverSurface>
            <button id="button">button</button>
          </PopoverSurface>
        </Popover>,
      );

      cy.get('#trigger')
        .click()
        .get(popoverContentSelector)
        .should('exist')
        .get('#button')
        .focus()
        .type('{esc}')
        .get(popoverContentSelector)
        .should('not.exist')
        .get('#trigger')
        .should('have.focus');
    });
  });

  describe('Opens menu', () => {
    it('should keep focus in popover once menu is dismissed with mouse', () => {
      mount(
        <Popover trapFocus>
          <PopoverTrigger>
            <button>Popover trigger</button>
          </PopoverTrigger>
          <PopoverSurface>
            <Menu>
              <MenuTrigger disableButtonEnhancement>
                <button id="menu-trigger">Menu trigger</button>
              </MenuTrigger>

              <MenuPopover>
                <MenuList>
                  <MenuItem id="first-item">Item a</MenuItem>
                  <MenuItem>Item b</MenuItem>
                </MenuList>
              </MenuPopover>
            </Menu>
          </PopoverSurface>
        </Popover>,
      );

      cy.get(popoverTriggerSelector)
        .click()
        .get('#menu-trigger')
        .click()
        .get('#first-item')
        .should('have.focus')
        .get('#menu-trigger')
        .click()
        .get('#first-item')
        .should('not.exist')
        .get('#menu-trigger')
        .should('have.focus');
    });

    it('should keep focus in popover once menu is dismissed with keyboard', () => {
      mount(
        <Popover trapFocus>
          <PopoverTrigger>
            <button>Popover trigger</button>
          </PopoverTrigger>
          <PopoverSurface>
            <Menu>
              <MenuTrigger disableButtonEnhancement>
                <button id="menu-trigger">Menu trigger</button>
              </MenuTrigger>

              <MenuPopover>
                <MenuList>
                  <MenuItem id="first-item">Item a</MenuItem>
                  <MenuItem>Item b</MenuItem>
                </MenuList>
              </MenuPopover>
            </Menu>
          </PopoverSurface>
        </Popover>,
      );

      cy.get(popoverTriggerSelector)
        .click()
        .get('#menu-trigger')
        .click()
        .get('#first-item')
        .should('have.focus')
        .type('{esc}')
        .get('#menu-trigger')
        .should('have.focus');
    });
  });
});
