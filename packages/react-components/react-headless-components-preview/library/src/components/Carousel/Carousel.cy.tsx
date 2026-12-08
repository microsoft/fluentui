import * as React from 'react';
import { createPortal, flushSync } from 'react-dom';
import { mount } from '@fluentui/scripts-cypress';
import { useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import type { SlotRenderFunction } from '@fluentui/react-utilities';
import { Carousel } from './Carousel';
import type { CarouselProps } from './Carousel.types';
import { CarouselViewport } from './CarouselViewport';
import type { CarouselViewportProps } from './CarouselViewport';
import { CarouselCard } from './CarouselCard';
import { CarouselPage } from './CarouselPage';
import { CarouselPrevious } from './CarouselPrevious';
import { CarouselNext } from './CarouselNext';
import { CarouselNav } from './CarouselNav';
import { CarouselNavButton } from './CarouselNavButton';
import { CarouselAutoplayButton } from './CarouselAutoplayButton';
import { Tooltip } from '../Tooltip';

/** These tests name every card themselves, as "Slide 1 of 5", and select cards by those names. */
const keepSlideName = (position: number, total: number, name?: string): string =>
  name ?? `Slide ${position} of ${total}`;

/** A viewport that puts every `perPage` of its children on one `CarouselPage`. */
const PagedViewport = ({ perPage = 1, children, ...props }: CarouselViewportProps & { perPage?: number }) => {
  const slides = React.Children.toArray(children);
  return (
    <CarouselViewport {...props}>
      {Array.from({ length: Math.ceil(slides.length / perPage) }, (_, i) => (
        <CarouselPage key={i}>{slides.slice(i * perPage, (i + 1) * perPage)}</CarouselPage>
      ))}
    </CarouselViewport>
  );
};

/**
 * Starts script animations on the incoming page as the carousel reads its animations, like an effect that calls
 * `element.animate()` would. The carousel tracks them along with the page's CSS animations.
 */
const animateIncoming = (animate: (incoming: HTMLElement) => void) =>
  cy.window().then(win => {
    const original = win.Element.prototype.getAnimations;
    cy.stub(win.Element.prototype, 'getAnimations').callsFake(function (this: Element, options?: GetAnimationsOptions) {
      if (this.hasAttribute('data-incoming')) {
        animate(this as HTMLElement);
      }
      return original.call(this, options);
    });
  });

/** Turns off the example's CSS page animations, leaving only the ones a test starts. */
const noCssMotion = '.viewport[data-direction] > [data-carousel-page] { animation: none; }';

const freezeWhenReady = (target: HTMLElement): Animation => {
  const animation = target.animate([], 60000);
  animation.updatePlaybackRate(0);
  return animation;
};

const setReducedMotionPreference = (value?: 'no-preference' | 'reduce') =>
  cy.then(() =>
    Cypress.automation('remote:debugger:protocol', {
      command: 'Emulation.setEmulatedMedia',
      params: { features: value ? [{ name: 'prefers-reduced-motion', value }] : [] },
    }),
  );

describe('Carousel browser behavior', () => {
  let styles: string;
  beforeEach(() => setReducedMotionPreference('no-preference'));
  afterEach(() => setReducedMotionPreference());

  before(() => {
    const storiesRoot = Cypress.spec.absolute.replace(/[/\\]library[/\\]src[/\\].*$/, '/stories');
    cy.readFile(`${storiesRoot}/.storybook/tokens.css`).then(tokens => {
      cy.readFile(`${storiesRoot}/src/Carousel/carousel.module.css`).then(css => {
        styles = `${tokens}\n${css}`;
      });
    });
  });
  const renderCarousel = ({
    autoplay = false,
    cssMotion = true,
    ...props
  }: Partial<CarouselProps> & { autoplay?: boolean; cssMotion?: boolean } = {}) =>
    mount(
      <div className="example">
        <style>{cssMotion ? styles : `${styles}\n${noCssMotion}`}</style>
        <button>Before</button>
        <Carousel getSlideLabel={keepSlideName} id="lessons" aria-label="Lessons" className="carousel" {...props}>
          {autoplay && <CarouselAutoplayButton className="button playback" />}
          <CarouselPrevious button={{ className: 'button', children: <span aria-hidden>‹</span> }} />
          <CarouselViewport className="viewport grouped">
            {[[1, 2], [3, 4], [5]].map(group => (
              <CarouselPage key={group[0]} className="page">
                {group.map(index => (
                  <CarouselCard key={index} aria-label={`Slide ${index} of 5`}>
                    <button>Action {index}</button>
                  </CarouselCard>
                ))}
              </CarouselPage>
            ))}
          </CarouselViewport>
          <CarouselNext button={{ className: 'button', children: <span aria-hidden>›</span> }} />
          <CarouselNav />
        </Carousel>
        <button>After</button>
      </div>,
    );

  it('keeps inactive actions out of Tab order and recovers boundary focus after motion', () => {
    renderCarousel();
    cy.contains('button', 'Before').focus().realPress('Tab');
    cy.get('[aria-label="Slide 1 of 5"]').should('be.focused').realPress('Tab');
    cy.contains('button', 'Action 1').should('be.focused').realPress('Tab');
    cy.get('[aria-label="Slide 2 of 5"]').should('be.focused').realPress('Tab');
    cy.contains('button', 'Action 2').should('be.focused').realPress('Tab');
    cy.get('[data-carousel-action="next"]').should('be.focused').realPress('Enter');
    cy.get('[aria-busy="false"]').should('exist');
    cy.get('[data-carousel-action="next"]').should('be.focused').realPress('Enter');
    cy.get('[data-carousel-button="next"]').should('have.attr', 'hidden');
    cy.get('[data-carousel-button="next"]').should('have.attr', 'inert');
    cy.get('[aria-label="Slide 5 of 5"]').should('be.focused').realPress('Tab');
    cy.contains('button', 'Action 5').should('be.focused').realPress('Tab');
    cy.get('[aria-selected="true"]').should('be.focused').realPress('Home');
    cy.get('[role="tab"]').first().should('be.focused').and('have.attr', 'aria-selected', 'true');
  });

  it('settles after the CSS page animations, or immediately when reduced motion removes them', () => {
    renderCarousel();
    cy.get('[data-carousel-action="next"]').click();
    cy.get('.viewport').should('have.attr', 'data-direction', 'next').and('have.attr', 'aria-busy', 'true');
    cy.get('[data-incoming]').then(([page]) => expect(page.getAnimations()).to.have.length(1));
    cy.get('[data-outgoing]').then(([page]) => expect(page.getAnimations()).to.have.length(1));
    cy.get('.viewport').should('have.attr', 'aria-busy', 'false').and('not.have.attr', 'data-direction');
    cy.get('[data-incoming], [data-outgoing]').should('not.exist');

    setReducedMotionPreference('reduce');
    cy.get('[data-carousel-action="previous"]').then(([previous]) => {
      flushSync(() => previous.click());
      const viewport = previous.ownerDocument.querySelector('.viewport')!;
      expect(viewport).to.have.attr('aria-busy', 'false');
      expect(viewport.querySelector('[data-incoming], [data-outgoing]')).to.equal(null);
    });
  });

  it('mirrors nav keys and retains button width in RTL', () => {
    renderCarousel({ dir: 'rtl' });
    cy.get('[data-carousel-button="next"] [aria-hidden="true"]').should(
      'have.css',
      'transform',
      'matrix(-1, 0, 0, 1, 0, 0)',
    );
    cy.get('.viewport').then(viewports => {
      const { x, width, height } = viewports[0].getBoundingClientRect();
      cy.get('[aria-selected="true"]').focus().realPress('ArrowLeft');
      cy.get('[role="tab"]').eq(1).should('be.focused').and('have.attr', 'aria-selected', 'true');
      cy.get('[aria-busy="false"]').should('exist');
      cy.get('[aria-selected="true"]').realPress('End');
      cy.get('[role="tab"]').last().should('be.focused').and('have.attr', 'aria-selected', 'true');
      cy.get('[aria-busy="false"]').should('exist');
      cy.get('.viewport').should(next => {
        const rect = next[0].getBoundingClientRect();
        expect(rect.x).to.equal(x);
        expect(rect.width).to.equal(width);
        expect(rect.height).to.equal(height);
      });
    });
  });

  it('mirrors chevrons, nav keys and the slide axis according to the nearest direction', () => {
    renderCarousel();
    const axis = () =>
      cy.get('.carousel').then(([el]) => getComputedStyle(el).getPropertyValue('--carousel-axis').trim());
    cy.get('.example').invoke('attr', 'dir', 'rtl');
    cy.get('[role="region"]').should('not.have.attr', 'dir');
    const glyph = '[data-carousel-button="next"] [aria-hidden="true"]';
    cy.get(glyph).should('have.css', 'transform', 'matrix(-1, 0, 0, 1, 0, 0)');
    cy.get('[aria-selected="true"]').focus().realPress('ArrowLeft');
    cy.get('[role="tab"]').eq(1).should('be.focused').and('have.attr', 'aria-selected', 'true');
    axis().should('equal', '-1');
    cy.get('.carousel').invoke('attr', 'dir', 'ltr');
    cy.get(glyph).should('have.css', 'transform', 'none');
    cy.get('[aria-selected="true"]').realPress('ArrowLeft');
    cy.get('[role="tab"]').first().should('be.focused').and('have.attr', 'aria-selected', 'true');
    // Without :dir() support (older Chromium), the [dir='ltr'] fallback sets the axis to 1 instead of leaving it unset.
    axis().should('be.oneOf', ['', '1']);
  });

  it('names arrows through aria-label unless the button slot names them', () => {
    mount(
      <>
        <span id="next-name">Next lesson</span>
        <Carousel getSlideLabel={keepSlideName} aria-label="Lessons">
          <CarouselPrevious button={{ 'aria-label': 'Précédent' }} />
          <PagedViewport>{['First', 'Second', 'Third']}</PagedViewport>
          <CarouselNext button={{ 'aria-labelledby': 'next-name' }} />
        </Carousel>
        <Carousel getSlideLabel={keepSlideName} aria-label="Defaults" circular>
          <CarouselPrevious />
          <PagedViewport>{['First', 'Second']}</PagedViewport>
          <CarouselNext />
        </Carousel>
      </>,
    );
    cy.get('[aria-label="Lessons"] [data-carousel-action="next"]')
      .should('have.attr', 'aria-labelledby', 'next-name')
      .and('not.have.attr', 'aria-label');
    cy.get('[aria-label="Lessons"] [data-carousel-action="next"]').click();
    cy.get('[aria-label="Lessons"] [data-carousel-action="previous"]').should('have.attr', 'aria-label', 'Précédent');
    cy.get('[aria-label="Defaults"] [data-carousel-action="previous"]').should('have.attr', 'aria-label', 'Previous');
    cy.get('[aria-label="Defaults"] [data-carousel-action="next"]').should('have.attr', 'aria-label', 'Next');
  });

  it('composes a Tooltip that shows the arrow name through the button slot render function', () => {
    const withTooltip: SlotRenderFunction<React.ComponentPropsWithRef<'button'>> = (Component, props) => (
      <Tooltip relationship="inaccessible" content={props['aria-label'] ?? ''}>
        <Component {...props} />
      </Tooltip>
    );
    mount(
      <Carousel getSlideLabel={keepSlideName} aria-label="Lessons" circular>
        <PagedViewport>{['First', 'Second']}</PagedViewport>
        <CarouselNext button={{ children: withTooltip, 'aria-label': 'Next lesson' }} />
      </Carousel>,
    );
    cy.get('[data-carousel-action="next"]').focus();
    cy.contains('[role="tooltip"]', 'Next lesson').should('be.visible');
    cy.get('[data-carousel-action="next"]').should('not.have.attr', 'aria-labelledby');
    cy.get('[data-carousel-action="next"]').should('not.have.attr', 'aria-describedby');
    cy.get('[data-carousel-action="next"]').should('have.attr', 'aria-label', 'Next lesson');
  });

  it('focuses the Next button and calls onFocus once when it mounts with autoFocus', () => {
    const onFocus = cy.stub();
    mount(
      <Carousel getSlideLabel={keepSlideName} aria-label="Lessons">
        <CarouselPrevious />
        <PagedViewport>{['First', 'Second']}</PagedViewport>
        <CarouselNext button={{ autoFocus: true, onFocus }} />
      </Carousel>,
    );
    cy.get('[data-carousel-action="next"]').should('be.focused');
    cy.wrap(onFocus).should('have.been.calledOnce');
  });

  it('honors tab autofocus once when a complete nav mounts on an existing carousel', () => {
    const onFocus = cy.stub();
    let updateNav: (nav: { disabled?: boolean; hidden?: boolean }) => void;
    const Collection = () => {
      const [nav, setNav] = React.useState<{ disabled?: boolean; hidden?: boolean }>();
      updateNav = setNav;
      return (
        <>
          <button>Outside</button>
          <Carousel getSlideLabel={keepSlideName} aria-label="Lessons">
            <PagedViewport>{['First', 'Second']}</PagedViewport>
            {nav && (
              <CarouselNav hidden={nav.hidden}>
                {i => (
                  <CarouselNavButton
                    index={i}
                    autoFocus={i === 0}
                    onFocus={onFocus}
                    disabled={i === 1 && nav.disabled}
                  />
                )}
              </CarouselNav>
            )}
          </Carousel>
        </>
      );
    };
    mount(<Collection />);
    cy.contains('button', 'Outside').focus();
    cy.then(() => updateNav({}));
    cy.get('[role="tablist"] [role="tab"]').first().should('be.focused');
    cy.wrap(onFocus).should('have.been.calledOnce');

    cy.contains('button', 'Outside').focus();
    cy.then(() => updateNav({}));
    cy.contains('button', 'Outside').should('be.focused');
    cy.then(() => updateNav({ disabled: true }));
    cy.get('[role="tablist"]').should('not.exist');
    cy.then(() => updateNav({}));
    cy.get('[role="tablist"]').should('be.visible');
    cy.then(() => updateNav({ hidden: true }));
    cy.get('[role="tab"]').should('not.exist');
    cy.then(() => updateNav({}));
    cy.get('[role="tablist"]').should('be.visible');
    cy.contains('button', 'Outside').should('be.focused');
    cy.wrap(onFocus).should('have.been.calledOnce');
  });

  it('calls the nav root focus callbacks for tab autofocus on mount', () => {
    const onFocus = cy.stub();
    const onBlur = cy.stub();
    mount(
      <>
        <Carousel getSlideLabel={keepSlideName} aria-label="Lessons">
          <PagedViewport>{['First', 'Second']}</PagedViewport>
          <CarouselNav onFocus={onFocus} onBlur={onBlur}>
            {i => <CarouselNavButton index={i} autoFocus={i === 0} />}
          </CarouselNav>
        </Carousel>
        <button>After</button>
      </>,
    );
    cy.get('[role="tab"]').first().should('be.focused');
    cy.wrap(onFocus).should('have.been.calledOnce');
    cy.contains('button', 'After').focus();
    cy.wrap(onBlur).should('have.been.calledOnce');
  });

  for (const unavailable of ['hidden', 'inert', 'aria-disabled', 'single page'] as const) {
    it(`moves focus from a nav removed as ${unavailable} into the selected group`, () => {
      let retire: () => void;
      const Collection = () => {
        const [retired, setRetired] = React.useState(false);
        retire = () => setRetired(true);
        const flag = retired && unavailable !== 'single page' ? { [unavailable]: true } : {};
        return (
          <>
            <button>Outside</button>
            <Carousel getSlideLabel={keepSlideName} aria-label="Lessons" circular>
              <CarouselPrevious />
              <PagedViewport>
                <CarouselCard aria-label="Slide 1 of 2">First</CarouselCard>
                {!(retired && unavailable === 'single page') && (
                  <CarouselCard aria-label="Slide 2 of 2">Second</CarouselCard>
                )}
              </PagedViewport>
              <CarouselNext />
              <CarouselNav {...flag} />
            </Carousel>
          </>
        );
      };
      mount(<Collection />);
      cy.get('[role="tab"]').first().focus().should('be.focused');
      cy.then(() => retire());
      cy.get('[role="tablist"]').should('not.exist');
      cy.get('[aria-label^="Slide 1 of"]').should('be.focused');
      cy.get('[role="tab"]').should('not.exist');
    });
  }

  it('keeps an incomplete flex tablist hidden and out of focus order until its tabs are operable', () => {
    const onFocus = cy.stub();
    let enableTabs: () => void;
    const Collection = () => {
      const [disabled, setDisabled] = React.useState(true);
      enableTabs = () => setDisabled(false);
      return (
        <>
          <button>Before</button>
          <Carousel getSlideLabel={keepSlideName} aria-label="Lessons">
            <PagedViewport>{['First', 'Second']}</PagedViewport>
            <CarouselNav style={{ display: 'flex' }}>
              {index => (
                <CarouselNavButton
                  index={index}
                  autoFocus={index === 0}
                  onFocus={onFocus}
                  disabled={disabled && index === 1}
                />
              )}
            </CarouselNav>
          </Carousel>
          <button>After</button>
        </>
      );
    };
    mount(<Collection />);
    cy.get('[role="tablist"]').should('not.exist');
    cy.get('[role="tab"]')
      .first()
      .should('not.be.visible')
      .closest('[inert]')
      .should('have.attr', 'aria-hidden', 'true');
    cy.contains('button', 'Before').focus().realPress('Tab');
    cy.contains('button', 'After').should('be.focused');
    cy.get('[role="tab"]')
      .first()
      .then(tab => tab[0].focus());
    cy.contains('button', 'After').should('be.focused');
    cy.contains('[data-carousel-page]', 'Second').should('be.visible');
    cy.then(() => enableTabs());
    cy.get('[role="tablist"]').should('be.visible').and('have.css', 'display', 'flex');
    cy.contains('button', 'After').should('be.focused');
    cy.wrap(onFocus).should('not.have.been.called');
    cy.get('[role="tab"]').last().click().should('have.attr', 'aria-selected', 'true');
    cy.contains('[role="tabpanel"]', 'Second').should('be.visible');
  });

  it('moves focus from a nav that becomes incomplete into the selected group, leaving outside focus alone', () => {
    let disable: (index: number | undefined) => void;
    const Collection = () => {
      const [disabled, setDisabled] = React.useState<number>();
      disable = setDisabled;
      return (
        <>
          <button>Outside</button>
          <Carousel getSlideLabel={keepSlideName} aria-label="Lessons" defaultActiveIndex={1}>
            <CarouselPrevious />
            <PagedViewport>
              <CarouselCard aria-label="Slide 1 of 3">First</CarouselCard>
              <CarouselCard aria-label="Slide 2 of 3">Second</CarouselCard>
              <CarouselCard aria-label="Slide 3 of 3">Third</CarouselCard>
            </PagedViewport>
            <CarouselNext />
            <CarouselNav>{i => <CarouselNavButton index={i} disabled={i === disabled} />}</CarouselNav>
          </Carousel>
        </>
      );
    };
    mount(<Collection />);
    cy.get('[role="tab"]').first().focus().should('be.focused');
    cy.then(() => disable(2));
    cy.get('[role="tablist"]').should('not.exist');
    cy.get('[aria-label="Slide 2 of 3"]').should('be.focused');
    cy.then(() => disable(undefined));
    cy.get('[role="tablist"]').should('be.visible');
    cy.get('[role="tab"]').eq(1).should('have.attr', 'aria-selected', 'true').focus().should('be.focused');
    // The focused tab itself becoming unavailable.
    cy.then(() => disable(1));
    cy.get('[aria-label="Slide 2 of 3"]').should('be.focused');
    cy.then(() => disable(undefined));
    cy.get('[role="tablist"]').should('be.visible');
    cy.contains('button', 'Outside').focus();
    cy.then(() => disable(0));
    cy.get('[role="tablist"]').should('not.exist');
    cy.contains('button', 'Outside').should('be.focused');
  });

  it('makes a tab panel of plain slides a keyboard stop, but not a panel of cards', () => {
    mount(
      <>
        <button>Before</button>
        <Carousel getSlideLabel={keepSlideName} aria-label="Plain">
          <PagedViewport>{['First', 'Second']}</PagedViewport>
          <CarouselNav />
        </Carousel>
        <Carousel getSlideLabel={keepSlideName} aria-label="Cards">
          <PagedViewport>
            <CarouselCard aria-label="Slide 1 of 2">Third</CarouselCard>
            <CarouselCard aria-label="Slide 2 of 2">Fourth</CarouselCard>
          </PagedViewport>
          <CarouselNav />
        </Carousel>
      </>,
    );
    cy.contains('button', 'Before').focus().realPress('Tab');
    cy.focused().should('have.attr', 'role', 'tabpanel').and('have.text', 'First');
    cy.realPress('Tab');
    cy.focused().should('have.attr', 'role', 'tab').realPress('ArrowRight');
    cy.focused().should('have.attr', 'aria-selected', 'true').realPress(['Shift', 'Tab']);
    cy.focused().should('have.attr', 'role', 'tabpanel').and('have.text', 'Second');
    cy.realPress('Tab');
    cy.realPress('Tab');
    cy.focused().should('have.attr', 'aria-label', 'Slide 1 of 2').and('have.text', 'Third');
    cy.realPress(['Shift', 'Tab']);
    cy.focused().should('have.attr', 'role', 'tab');
  });

  it('allows autofocus in a static slide on the first commit', () => {
    const capture = cy.stub();
    mount(
      <Carousel getSlideLabel={keepSlideName} aria-label="Notes" onFocusCapture={capture}>
        <PagedViewport>
          <CarouselCard aria-label="Note">
            <input autoFocus aria-label="Note" />
          </CarouselCard>
        </PagedViewport>
      </Carousel>,
    );
    cy.get('[aria-label="Note"]').should('be.focused');
    cy.wrap(capture).should('have.been.calledOnce');
  });

  it('navigates with inline callback refs that capture each tab in a nav-only template', () => {
    const captured: (HTMLButtonElement | null)[] = [];
    const Example = () => {
      const tabs = React.useRef(captured);
      return (
        <Carousel getSlideLabel={keepSlideName} aria-label="Lessons">
          <PagedViewport>{['First', 'Second']}</PagedViewport>
          <CarouselNav>
            {i => (
              <CarouselNavButton
                index={i}
                ref={node => {
                  tabs.current[i] = node;
                }}
              />
            )}
          </CarouselNav>
        </Carousel>
      );
    };
    mount(<Example />);
    cy.get('[role="tab"]')
      .should('have.length', 2)
      .then(elements => {
        const nodes = Array.from(elements);
        expect(captured).to.deep.equal(nodes);
        cy.wrap(nodes[0]).focus().realPress('ArrowRight');
        cy.contains('[role="tabpanel"]', 'Second').should('be.visible');
        cy.wrap(nodes[1]).should('be.focused').and('have.attr', 'aria-selected', 'true');
        cy.then(() => expect(captured).to.deep.equal(nodes));
      });
  });

  it('keeps one custom trigger inert while static and honors autofocus only on its first reveal', () => {
    const render = cy.stub();
    const onFocus = cy.stub();
    const onClick = cy.stub();
    const renderButton: SlotRenderFunction<React.ComponentPropsWithRef<'button'>> = (Component, props) => {
      render();
      return <Component {...props} />;
    };
    let update: (circular: boolean) => void;
    let rename: () => void;
    const Next = () => {
      const [title, setTitle] = React.useState<string>();
      rename = () => setTitle('Updated');
      return (
        <CarouselNext
          style={{ display: 'flex' }}
          button={{ children: renderButton, autoFocus: true, onFocus, onClick, title }}
        />
      );
    };
    const Example = () => {
      const [circular, setCircular] = React.useState(false);
      update = setCircular;
      return (
        <>
          <button>Before</button>
          <Carousel getSlideLabel={keepSlideName} aria-label="Lessons" circular={circular}>
            <PagedViewport>{['First', 'Second']}</PagedViewport>
            <Next />
          </Carousel>
          <button>After</button>
        </>
      );
    };
    mount(<Example />, { strict: false });
    const next = '[data-carousel-action="next"]';
    cy.contains('button', 'Before').focus().realPress('Tab');
    cy.contains('button', 'After').should('be.focused');
    cy.get('[aria-label="Lessons"]').then(carousel => {
      expect(carousel.find(next).filter(':visible')).to.have.length(0);
      const [button] = carousel.find(next);
      if (button) {
        button.focus();
        button.click();
        expect(button.ownerDocument.activeElement).not.to.equal(button);
      }
      cy.then(() => update(true));
      cy.get(next)
        .should('have.length', 1)
        .and('be.focused')
        .then(([visibleButton]) => {
          if (button) {
            expect(visibleButton).to.equal(button);
          }
        });
    });
    cy.wrap(onClick).should('not.have.been.called');
    cy.wrap(onFocus).should('have.been.calledOnce');
    cy.then(() => {
      render.resetHistory();
      flushSync(rename);
      expect(render).to.have.been.calledOnce;
    });
    cy.get(next).should('have.attr', 'title', 'Updated');
    cy.contains('button', 'After').focus();
    cy.then(() => update(false));
    cy.get(`${next}:visible`).should('not.exist');
    cy.then(() => update(true));
    cy.get(next).should('be.visible');
    cy.contains('button', 'After').should('be.focused');
    cy.wrap(onFocus).should('have.been.calledOnce');
  });

  it('keeps the boundary layout slot of a display:flex root and unmounts its custom arrow', () => {
    const renderButton: SlotRenderFunction<React.ComponentPropsWithRef<'button'>> = (Component, props) => (
      <Component {...props}>Next glyph</Component>
    );
    mount(
      <Carousel getSlideLabel={keepSlideName} aria-label="Lessons">
        <CarouselPrevious />
        <PagedViewport>{['First', 'Second']}</PagedViewport>
        <CarouselNext style={{ display: 'flex', width: '4em' }} button={{ children: renderButton }} />
      </Carousel>,
    );
    cy.get('[data-carousel-button="next"]').then(([root]) => {
      const width = root.getBoundingClientRect().width;
      cy.contains('button', 'Next glyph').focus().realPress('Enter');
      cy.get('[data-carousel-button="next"][hidden]').should(el => {
        expect(el).to.have.length(1);
        expect(el[0].getBoundingClientRect().width).to.equal(width).and.to.be.greaterThan(0);
        expect(el).to.have.attr('inert');
        expect(el[0].childElementCount).to.equal(0);
      });
      cy.contains('button', 'Next glyph').should('not.exist');
      cy.get('[data-carousel-action="previous"]').click();
      cy.contains('button', 'Next glyph').should('be.visible');
    });
  });

  [false, true].forEach(onSelectedPage => {
    it(`${onSelectedPage ? 'preserves' : 'recovers'} autofocus when paging starts at a controlled index`, () => {
      const adapter = cy.stub();
      animateIncoming(adapter);
      mount(
        <Carousel getSlideLabel={keepSlideName} aria-label="Lessons" activeIndex={1}>
          <PagedViewport>
            <input autoFocus={!onSelectedPage} aria-label="First" />
            <CarouselCard aria-label="Second">
              <input autoFocus={onSelectedPage} aria-label="Second" />
            </CarouselCard>
          </PagedViewport>
          <CarouselNav />
        </Carousel>,
      );
      cy.get(onSelectedPage ? '[aria-label="Second"]' : '[aria-roledescription="slide"]').should('be.focused');
      cy.get('[aria-label="First"]').closest('[data-carousel-page]').should('have.attr', 'inert');
      cy.wrap(adapter).should('not.have.been.called');
    });
  });

  it('recovers only focus that entering paged mode would hide inside a shadow root', () => {
    let setControls: (value: boolean) => void;
    const adapter = cy.stub();
    animateIncoming(adapter);
    const Example = () => {
      const [shadow, setShadow] = React.useState<ShadowRoot>();
      const attach = React.useCallback((node: HTMLDivElement | null) => {
        if (node) {
          setShadow(node.shadowRoot ?? node.attachShadow({ mode: 'open' }));
        }
      }, []);
      const [controls, set] = React.useState(false);
      setControls = set;
      return (
        <div ref={attach} id="host">
          {shadow &&
            createPortal(
              <>
                <button>Outside</button>
                <Carousel getSlideLabel={keepSlideName} aria-label="Lessons">
                  <PagedViewport>
                    <CarouselCard aria-label="First">
                      <input aria-label="First" />
                    </CarouselCard>
                    <input aria-label="Second" />
                  </PagedViewport>
                  {controls && <CarouselNav />}
                </Carousel>
              </>,
              shadow,
            )}
        </div>
      );
    };
    mount(<Example />);
    const find = (selector: string) => cy.get('#host').shadow().find(selector);
    const expectFocus = (selector: string) =>
      find(selector).should(el => expect((el[0].getRootNode() as ShadowRoot).activeElement).to.equal(el[0]));
    for (const [source, target] of [
      ['input[aria-label="Second"]', '[aria-roledescription="slide"]'],
      ['input[aria-label="First"]', 'input[aria-label="First"]'],
      ['button', 'button'],
    ]) {
      find(source).focus();
      cy.then(() => setControls(true));
      find('[aria-label="Second"]').closest('[data-carousel-page]').should('have.attr', 'inert');
      expectFocus(target);
      cy.then(() => setControls(false));
      find('[aria-label="Second"]').should('be.visible');
    }
    cy.wrap(adapter).should('not.have.been.called');
  });

  it('recovers focus when the focused arrow retires without a page change', () => {
    let removeLast: () => void;
    const Collection = () => {
      const [last, setLast] = React.useState(true);
      removeLast = () => setLast(false);
      return (
        <Carousel getSlideLabel={keepSlideName} aria-label="Lessons" defaultActiveIndex={1}>
          <CarouselPrevious />
          <PagedViewport>
            <CarouselCard aria-label="Slide 1 of 2">First</CarouselCard>
            <CarouselCard aria-label="Slide 2 of 2">Second</CarouselCard>
            {last && <CarouselCard aria-label="Slide 3 of 3">Third</CarouselCard>}
          </PagedViewport>
          <CarouselNext />
        </Carousel>
      );
    };
    mount(<Collection />);
    cy.get('[data-carousel-action="next"]').focus();
    cy.then(() => removeLast());
    cy.get('[aria-label="Slide 2 of 2"]').should('be.focused');
  });

  it('recovers focus when a focused portaled arrow retires without a page change', () => {
    const portaled: SlotRenderFunction<React.ComponentPropsWithRef<'button'>> = (Component, props) =>
      createPortal(<Component {...props} />, document.body);
    let removeLast: () => void;
    const Collection = () => {
      const [last, setLast] = React.useState(true);
      removeLast = () => setLast(false);
      return (
        <Carousel getSlideLabel={keepSlideName} aria-label="Lessons" defaultActiveIndex={1}>
          <CarouselPrevious />
          <PagedViewport>
            <CarouselCard aria-label="Slide 1 of 2">First</CarouselCard>
            <CarouselCard aria-label="Slide 2 of 2">Second</CarouselCard>
            {last && <CarouselCard aria-label="Slide 3 of 3">Third</CarouselCard>}
          </PagedViewport>
          <CarouselNext button={{ children: portaled }} />
        </Carousel>
      );
    };
    mount(<Collection />);
    cy.get('[data-carousel-action="next"]').focus();
    cy.then(() => removeLast());
    cy.get('[data-carousel-action="next"]').should('not.exist');
    cy.get('[aria-label="Slide 2 of 2"]').should('be.focused');
  });

  it('moves focus into the content when a focused Play button retires because paging ends', () => {
    let shrink: () => void;
    const Collection = () => {
      const [count, setCount] = React.useState(2);
      shrink = () => setCount(1);
      return (
        <Carousel getSlideLabel={keepSlideName} aria-label="Lessons">
          <CarouselAutoplayButton />
          <PagedViewport>
            {['First', 'Second'].slice(0, count).map((text, i) => (
              <CarouselCard key={text} aria-label={`Slide ${i + 1} of ${count}`}>
                {text}
              </CarouselCard>
            ))}
          </PagedViewport>
          <CarouselNav />
        </Carousel>
      );
    };
    mount(<Collection />);
    cy.get('[data-carousel-action="autoplay"]').focus();
    cy.then(() => shrink());
    cy.get('[data-carousel-action="autoplay"]').should('not.exist');
    cy.get('[aria-label="Slide 1 of 1"]').should('be.focused');
  });

  it('recovers boundary focus from an arrow a render function portals outside the root', () => {
    const portaled: SlotRenderFunction<React.ComponentPropsWithRef<'button'>> = (Component, props) =>
      createPortal(<Component {...props} />, document.body);
    mount(
      <Carousel getSlideLabel={keepSlideName} aria-label="Lessons">
        <CarouselPrevious />
        <PagedViewport>
          <CarouselCard aria-label="Slide 1 of 2">First</CarouselCard>
          <CarouselCard aria-label="Slide 2 of 2">Second</CarouselCard>
        </PagedViewport>
        <CarouselNext button={{ children: portaled }} />
      </Carousel>,
    );
    cy.get('[data-carousel-action="next"]').then(([next]) => expect(next.closest('[role="region"]')).to.equal(null));
    cy.get('[data-carousel-action="next"]').focus().realPress('Enter');
    cy.get('[aria-label="Slide 2 of 2"]').should('be.focused');
  });

  [
    {
      name: 'a hidden card',
      slides: [
        <CarouselCard key="hidden" aria-label="Hidden" hidden>
          Hidden
        </CarouselCard>,
        <CarouselCard key="visible" aria-label="Slide 4 of 4">
          Visible
        </CarouselCard>,
      ],
      expected: '[aria-label="Slide 4 of 4"]',
    },
    {
      name: 'a hidden button',
      slides: [
        <div key="buttons">
          <button hidden>Hidden</button>
          <button>Available</button>
        </div>,
        <div key="last">Last</div>,
      ],
      expected: 'button:contains("Available")',
    },
    {
      name: 'a programmatic-only button followed by a summary',
      slides: [
        <div key="targets">
          <button tabIndex={-1}>Not a tab stop</button>
          <details>
            <summary>Open details</summary>More information
          </details>
        </div>,
        <div key="last">Last</div>,
      ],
      expected: 'summary',
    },
    {
      name: 'an unchecked radio in a group with a checked tab stop',
      slides: [
        <div key="radio">
          <input type="radio" name="choice" value="first" />
          <input type="radio" name="choice" value="current" defaultChecked />
        </div>,
        <div key="last">Last</div>,
      ],
      expected: 'input[value="current"]',
    },
    {
      name: 'all hidden candidates',
      slides: [
        <div key="buttons">
          <button hidden>Hidden</button>
        </div>,
        <div key="last">Last</div>,
      ],
      expected: '[aria-label="Page 2 of 2"]',
    },
  ].forEach(({ name, slides, expected }) => {
    it(`recovers boundary focus past ${name}`, () => {
      mount(
        <Carousel getSlideLabel={keepSlideName} aria-label="Focus recovery">
          <CarouselPrevious />
          <PagedViewport perPage={2}>
            <div>First</div>
            <div>Second</div>
            {slides}
          </PagedViewport>
          <CarouselNext />
        </Carousel>,
      );
      cy.get('[data-carousel-action="next"]').focus().realPress('Enter');
      cy.get(expected).should('be.focused');
    });
  });

  it('keeps playback first, starts paused, and stops when focus enters content', () => {
    renderCarousel({ autoplay: true, circular: true, autoplayInterval: 1000 });
    cy.contains('button', 'Before').focus().realPress('Tab');
    cy.contains('button', 'Play').should('be.focused').realPress('Enter');
    cy.contains('button', 'Pause').should('be.focused');
    cy.get('[role="tab"]').eq(1).should('have.attr', 'aria-selected', 'true');
    cy.contains('button', 'Pause').realPress('Tab');
    cy.contains('button', 'Play').should('exist');
    cy.get('[data-carousel-action="previous"]').should('be.focused');
    cy.get('.viewport').should('have.attr', 'aria-live', 'polite');
  });

  it("stops for pointer activation of a nested carousel's playback control, keeping its own exempt", () => {
    const outerTab = (position: number) => `[role="tab"][aria-label="Page ${position} of 3"]`;
    const outerSelected = (position: number) => cy.get(outerTab(position)).should('have.attr', 'aria-selected', 'true');
    // Rotation only advances on the fake clock, so slow commands can't move the outer carousel off the nested one.
    let clock: Cypress.Clock;
    cy.clock().then(value => {
      clock = value;
    });
    mount(
      <>
        <button id="outside">Outside</button>
        <Carousel getSlideLabel={keepSlideName} id="outer" aria-label="Outer" circular autoplayInterval={1000}>
          <CarouselAutoplayButton id="outer-playback" />
          <PagedViewport>
            <CarouselCard aria-label="Outer first">Outer first</CarouselCard>
            <CarouselCard aria-label="Outer second">
              <Carousel getSlideLabel={keepSlideName} id="inner" aria-label="Inner" circular autoplayInterval={60000}>
                <CarouselAutoplayButton id="inner-playback" />
                <PagedViewport>{['Inner first', 'Inner second']}</PagedViewport>
                <CarouselNav />
              </Carousel>
            </CarouselCard>
            <CarouselCard aria-label="Outer third">Outer third</CarouselCard>
          </PagedViewport>
          <CarouselNav />
        </Carousel>
      </>,
    );
    // Start with the pointer outside: a pointer left over the carousel by an earlier test would suspend it.
    cy.get('#outside').realHover();
    // The outer carousel's own Play/Pause is exempt from pointer interruption and hover suspension.
    cy.get('#outer-playback').realClick().should('have.text', 'Pause');
    // The timer arms after a passive effect and an IntersectionObserver callback, so advance the fake clock in
    // small steps until the outer carousel moves rather than assuming one tick lands after arming.
    cy.get(outerTab(2)).should($tab => {
      clock.tick(100);
      expect($tab).to.have.attr('aria-selected', 'true');
    });
    // Hovering the nested control suspends the outer rotation like any content.
    cy.get('#inner-playback').realHover();
    // pointerover renders at continuous priority: let it commit before advancing the frozen clock.
    cy.wait(250);
    cy.tick(3000);
    // Activating it stops the outer rotation. Its render also flushes any advance the tick caused.
    cy.get('#inner-playback').realClick();
    cy.get('#inner').should('have.attr', 'data-playing');
    cy.get('#outer').should('not.have.attr', 'data-playing');
    outerSelected(2);
  });

  it('waits only for finite motion, then recovers boundary focus', () => {
    let finite: Animation;
    animateIncoming(incoming => {
      finite = incoming.animate([], 60000);
      incoming.animate([], { duration: 100, iterations: Infinity });
      incoming.animate([], 60000).pause();
      freezeWhenReady(incoming);
    });
    renderCarousel({ defaultActiveIndex: 1, cssMotion: false });
    cy.get('[data-carousel-action="next"]').focus().realPress('Enter');
    cy.get('.viewport').should('have.attr', 'aria-busy', 'true');
    cy.get('[data-carousel-action="next"]').should('be.focused');
    cy.then(() => finite.finish());
    cy.get('.viewport').should('have.attr', 'aria-busy', 'false');
    cy.get('[aria-label="Slide 5 of 5"]').should('be.focused');
  });

  it('continues autoplay when none of the page animations is advancing', () => {
    animateIncoming(incoming => {
      incoming.animate([], 60000).pause();
      incoming.animate([], 60000).cancel();
      incoming.animate([], 60000).playbackRate = 0;
      freezeWhenReady(incoming);
    });
    renderCarousel({ autoplay: true, autoplayInterval: 1000, cssMotion: false });
    cy.contains('button', 'Play').focus().realPress('Enter');
    cy.get('[role="tab"]').last().should('have.attr', 'aria-selected', 'true');
    cy.get('.viewport').should('have.attr', 'aria-busy', 'false');
  });

  it('does not let canceled readiness settle the replacement transition', () => {
    const handles: Animation[] = [];
    animateIncoming(incoming => {
      // Like a consumer's effect, replace the running animation.
      handles[handles.length - 1]?.cancel();
      handles.push(incoming.animate([], 60000));
    });
    renderCarousel({ cssMotion: false });
    cy.get('[data-carousel-action="next"]')
      .focus()
      .then(([next]) => {
        // Commit both navigations before the browser can service the first pending play task.
        flushSync(() => next.click());
        expect(handles[0].pending).to.equal(true);
        flushSync(() => next.click());
        expect(handles[0].playState).to.equal('idle');
        return handles[1].ready;
      });
    cy.get('.viewport').should('have.attr', 'aria-busy', 'true');
    cy.get('[data-carousel-action="next"]').should('be.focused');
    cy.then(() => handles[1].finish());
    cy.get('[aria-label="Slide 5 of 5"]').should('be.focused');
    cy.get('.viewport').should('have.attr', 'aria-busy', 'false');
  });

  it('settles immediately when an input in the outgoing group would lose focus', () => {
    let change: (index: number) => void;
    const Controlled = () => {
      const [index, setIndex] = React.useState(0);
      change = setIndex;
      return (
        <Carousel getSlideLabel={keepSlideName} aria-label="Controlled" activeIndex={index}>
          <PagedViewport>
            <CarouselCard aria-label="Slide 1 of 2">
              <input aria-label="First" />
            </CarouselCard>
            <CarouselCard aria-label="Slide 2 of 2">
              <input aria-label="Second" />
            </CarouselCard>
          </PagedViewport>
          <CarouselNav />
        </Carousel>
      );
    };
    const animate = cy.stub();
    animateIncoming(animate);
    mount(<Controlled />);
    cy.get('input[aria-label="First"]').focus();
    cy.then(() => change(1));
    cy.get('[aria-label="Slide 2 of 2"]').should('be.focused');
    cy.get('[aria-busy="false"]').should('exist');
    // Motion is skipped, not waited for.
    cy.wrap(animate).should('not.have.been.called');
  });

  it('recovers focus when the browser drops it from the outgoing group before settlement', () => {
    let change: (index: number) => void;
    // A layout read after the commit lets the browser apply its focus fixup to the newly hidden group.
    const LayoutReader = () => {
      useIsomorphicLayoutEffect(() => {
        document.body.getBoundingClientRect();
        const active = document.activeElement as HTMLElement | null;
        if (active?.closest('[hidden]')) {
          active.blur();
        }
      });
      return null;
    };
    const Controlled = () => {
      const [index, setIndex] = React.useState(0);
      change = setIndex;
      return (
        <Carousel getSlideLabel={keepSlideName} aria-label="Controlled" activeIndex={index}>
          <PagedViewport>
            <CarouselCard aria-label="Slide 1 of 2">
              <input aria-label="First" />
            </CarouselCard>
            <CarouselCard aria-label="Slide 2 of 2">
              <input aria-label="Second" />
            </CarouselCard>
          </PagedViewport>
          <CarouselNav />
          <LayoutReader />
        </Carousel>
      );
    };
    mount(<Controlled />);
    cy.get('input[aria-label="First"]').focus();
    cy.then(() => change(1));
    cy.get('[aria-label="Slide 2 of 2"]').should('be.focused');
  });
});
