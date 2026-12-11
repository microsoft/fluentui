import * as React from 'react';
import { renderToString } from 'react-dom/server';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { isHTMLElement, useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import type { SlotRenderFunction } from '@fluentui/react-utilities';
import { isConformant } from '../../testing/isConformant';
import { Carousel } from './Carousel';
import type { CarouselProps } from './Carousel.types';
import { CarouselViewport } from './CarouselViewport';
import type { CarouselViewportProps } from './CarouselViewport';
import { CarouselPage } from './CarouselPage';
import type { CarouselPageProps } from './CarouselPage';
import { CarouselCard } from './CarouselCard';
import { CarouselPrevious } from './CarouselPrevious';
import { CarouselNext } from './CarouselNext';
import type { CarouselNextProps } from './CarouselNext';
import { CarouselNav } from './CarouselNav';
import { CarouselNavButton } from './CarouselNavButton';
import { CarouselAutoplayButton } from './CarouselAutoplayButton';
import type { CarouselAutoplayButtonProps } from './CarouselAutoplayButton';
import { useCarouselContext } from './carouselContext';
import { markCarouselPart, useCarouselCard, renderCarouselCard } from './index';
import { Provider } from '../Provider';

const items = ['A', 'B', 'C', 'D', 'E'];
/** Wraps every `perPage` slides in a `CarouselPage`. */
const paged = (slides: React.ReactNode[], perPage = 1) =>
  Array.from({ length: Math.ceil(slides.length / perPage) }, (_, i) => (
    <CarouselPage key={i}>{slides.slice(i * perPage, (i + 1) * perPage)}</CarouselPage>
  ));
/** The cards are numbered by the carousel; tests name them "Slide 1 of 5" to tell them from pages. */
const slideLabel = (position: number, total: number, name?: string) =>
  name ? `${name}, slide ${position} of ${total}` : `Slide ${position} of ${total}`;
const selected = () => screen.getByRole('tab', { selected: true });
const runningAnimation = (finished: Promise<unknown>, cancel: () => void): Animation =>
  ({
    finished,
    cancel,
    playState: 'running',
    playbackRate: 1,
    effect: { getComputedTiming: () => ({ endTime: 100 }) },
  } as unknown as Animation);

type ExampleProps = Partial<CarouselProps> & {
  buttons?: boolean;
  nav?: boolean;
  autoplay?: boolean | CarouselAutoplayButtonProps;
  slides?: React.ReactNode[];
  /** Slides per page. Defaults to 2. */
  perPage?: number;
  /** Pass `slides` to the viewport as they are, instead of wrapping each in a `CarouselCard` and grouping them. */
  raw?: boolean;
  viewport?: CarouselViewportProps;
  next?: CarouselNextProps;
};
const example = ({
  buttons = true,
  nav = true,
  autoplay = false,
  slides = items,
  perPage = 2,
  raw = false,
  viewport,
  next,
  ...props
}: ExampleProps = {}) => (
  <Carousel aria-label="Notes" getSlideLabel={slideLabel} {...props}>
    {autoplay && <CarouselAutoplayButton {...(typeof autoplay === 'object' ? autoplay : {})} />}
    {buttons && <CarouselPrevious />}
    <CarouselViewport {...viewport}>
      {raw
        ? slides
        : paged(
            slides.map((slide, i) => <CarouselCard key={i}>{slide}</CarouselCard>),
            perPage,
          )}
    </CarouselViewport>
    {buttons && <CarouselNext {...next} />}
    {nav && <CarouselNav>{index => <CarouselNavButton index={index} />}</CarouselNav>}
  </Carousel>
);
const restoreProperties: (() => void)[] = [];
const replaceProperty = (target: object, key: string, value: unknown) => {
  const descriptor = Object.getOwnPropertyDescriptor(target, key);
  Object.defineProperty(target, key, { configurable: true, value, writable: true });
  restoreProperties.push(() => {
    if (descriptor) {
      Object.defineProperty(target, key, descriptor);
    } else {
      Reflect.deleteProperty(target, key);
    }
  });
};

/**
 * jsdom has no animations. Stand in for the page's CSS: `animate` runs once per page change, when the carousel reads
 * the animations of the page marked `data-incoming`.
 */
const animatePages = (animate: (page: HTMLElement) => Animation[]) => {
  replaceProperty(HTMLElement.prototype, 'getAnimations', function (this: HTMLElement) {
    return this.hasAttribute('data-incoming') ? animate(this) : [];
  });
};

describe('Carousel', () => {
  isConformant({ Component: Carousel, displayName: 'Carousel', requiredProps: { 'aria-label': 'Notes' } });

  afterEach(() => {
    restoreProperties
      .splice(0)
      .reverse()
      .forEach(restore => restore());
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('groups slides, isolates inactive content and links tabs to panels', () => {
    const { container } = render(example());
    expect(selected()).toHaveAttribute('aria-label', 'Page 1 of 3');
    const panel = screen.getByRole('tabpanel');
    expect(panel).toBe(screen.getByRole('tabpanel', { name: 'Page 1 of 3' }));
    expect(selected()).toHaveAttribute('aria-controls', panel.id);
    expect(panel).toHaveAttribute('aria-labelledby', selected().id);
    expect(within(panel).getAllByRole('group')).toHaveLength(2);
    const last = container.querySelectorAll('[data-carousel-page]')[2];
    expect(last).toHaveAttribute('hidden');
    expect(last).toHaveAttribute('inert');
    expect(last).toHaveAttribute('aria-hidden', 'true');
    fireEvent.click(screen.getByRole('tab', { name: 'Page 3 of 3' }));
    expect(screen.getByRole('tabpanel')).toBe(last);
    expect(within(last as HTMLElement).getByRole('group', { name: 'Slide 5 of 5' })).toBeVisible();
    expect(last).not.toHaveAttribute('inert');
    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(selected()).toHaveAttribute('aria-label', 'Page 2 of 3');
  });

  it('treats each direct child as a page, including a CarouselPage rendered by a custom component', () => {
    const NotePage = ({ title, children }: { title: string; children?: React.ReactNode }) => (
      <CarouselPage as="section" data-title={title}>
        {children}
      </CarouselPage>
    );
    render(
      example({
        raw: true,
        slides: [
          <NotePage key="a" title="First">
            <CarouselCard aria-label="Slide 1 of 3">A</CarouselCard>
            <CarouselCard aria-label="Slide 2 of 3">B</CarouselCard>
          </NotePage>,
          <NotePage key="b" title="Second">
            <CarouselCard aria-label="Slide 3 of 3">C</CarouselCard>
          </NotePage>,
        ],
      }),
    );
    expect(screen.getAllByRole('tab')).toHaveLength(2);
    const panel = screen.getByRole('tabpanel', { name: 'Page 1 of 2' });
    expect(panel.tagName).toBe('SECTION');
    expect(panel).toHaveAttribute('data-title', 'First');
    expect(within(panel).getByRole('group', { name: 'Slide 2 of 3' })).toHaveTextContent('B');
    const second = screen.getByText('C').closest('[data-carousel-page]');
    expect(second).toHaveAttribute('hidden');
    expect(second).toHaveAttribute('inert');
    userEvent.click(screen.getByRole('tab', { name: 'Page 2 of 2' }));
    expect(screen.getByRole('tabpanel', { name: 'Page 2 of 2' })).toBe(second);
    expect(screen.getByRole('group', { name: 'Slide 3 of 3' })).toBeVisible();
  });

  it('renders a page that uses dangerouslySetInnerHTML instead of children', () => {
    const markup = example({
      raw: true,
      slides: [
        <CarouselPage key="a" dangerouslySetInnerHTML={{ __html: '<b>Raw</b>' }} />,
        <CarouselPage key="b">
          <CarouselCard aria-label="B">B</CarouselCard>
        </CarouselPage>,
      ],
    });
    expect(renderToString(markup)).toContain('<b>Raw</b>');
    render(markup);
    expect(screen.getByText('B')).toHaveAttribute('aria-label', 'B, slide 1 of 1');
  });

  it('treats each page inside a fragment as its own page', () => {
    render(
      <Carousel aria-label="Notes" id="demo">
        <CarouselViewport>
          <>
            <CarouselPage>
              <CarouselCard aria-label="A">A</CarouselCard>
            </CarouselPage>
            <CarouselPage>
              <CarouselCard aria-label="B">B</CarouselCard>
            </CarouselPage>
          </>
          <CarouselPage>
            <CarouselCard aria-label="C">C</CarouselCard>
          </CarouselPage>
        </CarouselViewport>
        <CarouselNav>{index => <CarouselNavButton index={index} />}</CarouselNav>
      </Carousel>,
    );
    const panels = screen.getAllByRole('tabpanel', { hidden: true });
    expect(new Set(panels.map(panel => panel.id)).size).toBe(3);
    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(3);
    userEvent.click(tabs[1]);
    expect(selected()).toBe(tabs[1]);
    expect(panels[1]).not.toHaveAttribute('hidden');
    expect(panels[0]).toHaveAttribute('hidden');
    expect(panels[2]).toHaveAttribute('hidden');
    expect(panels[1]).toHaveAttribute('aria-labelledby', tabs[1].id);
  });

  it('reports the mounted page count as pageCount once viewport mounts', () => {
    const Count = () => <output>{useCarouselContext().pageCount}</output>;
    render(
      <Carousel aria-label="Notes">
        <CarouselViewport>
          <CarouselPage>
            <div>A</div>
          </CarouselPage>
          <CarouselPage>
            <div>B</div>
          </CarouselPage>
        </CarouselViewport>
        <Count />
      </Carousel>,
    );
    expect(screen.getByRole('status')).toHaveTextContent('2');
  });

  it('keeps pages in a keyed fragment apart from siblings with similar keys', () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    render(
      example({
        raw: true,
        slides: [
          <React.Fragment key="foo">
            <CarouselPage>
              <CarouselCard aria-label="A">A</CarouselCard>
            </CarouselPage>
          </React.Fragment>,
          <CarouselPage key="foo.0">
            <CarouselCard aria-label="B">B</CarouselCard>
          </CarouselPage>,
          <CarouselPage key=".$foo.0">
            <CarouselCard aria-label="C">C</CarouselCard>
          </CarouselPage>,
        ],
      }),
    );
    expect(screen.getAllByRole('tabpanel', { hidden: true }).map(panel => panel.textContent)).toEqual(['A', 'B', 'C']);
    expect(error).not.toHaveBeenCalled();
  });

  it('applies inert and page registration to an element a page render function swaps', async () => {
    const resolvers: (() => void)[] = [];
    animatePages(() => [
      runningAnimation(
        new Promise<void>(resolve => {
          resolvers.push(resolve);
        }),
        jest.fn(),
      ),
    ]);
    let swap: () => void = () => undefined;
    const Swapper = React.forwardRef<HTMLElement, React.HTMLAttributes<HTMLElement>>((props, ref) => {
      const [tag, setTag] = React.useState<'section' | 'article'>('section');
      swap = () => setTag('article');
      return React.createElement(tag, { ...props, ref }, 'B');
    });
    const swapped: SlotRenderFunction<React.HTMLAttributes<HTMLElement>> = (_, props) => <Swapper {...props} />;
    render(
      example({
        raw: true,
        slides: [
          <CarouselPage key="a">
            <CarouselCard aria-label="A">A</CarouselCard>
          </CarouselPage>,
          <CarouselPage key="b">{swapped}</CarouselPage>,
        ],
      }),
    );
    act(() => swap());
    const page = screen.getByText('B').closest('[data-carousel-page]');
    expect(page?.tagName).toBe('ARTICLE');
    expect(page).toHaveAttribute('inert');
    userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(page).not.toHaveAttribute('inert');
    expect(page?.parentElement).toHaveAttribute('aria-busy', 'true');
    await act(async () => resolvers[0]());
    expect(page?.parentElement).toHaveAttribute('aria-busy', 'false');
  });

  it('keeps a page out of the tab order while any of its cards remains focusable', () => {
    const Cards = ({ both }: { both: boolean }) => (
      <>
        <CarouselCard aria-label="Slide 1">A</CarouselCard>
        {both && <CarouselCard aria-label="Slide 2">B</CarouselCard>}
      </>
    );
    const view = (both: boolean) =>
      example({
        raw: true,
        slides: [
          <CarouselPage key="a" data-testid="page">
            <Cards both={both} />
          </CarouselPage>,
          <CarouselPage key="b">
            <CarouselCard aria-label="Slide 3">C</CarouselCard>
          </CarouselPage>,
        ],
      });
    const { rerender } = render(view(true));
    expect(screen.getByTestId('page')).not.toHaveAttribute('tabindex');
    rerender(view(false));
    expect(screen.getByTestId('page')).not.toHaveAttribute('tabindex');
    expect(screen.getByRole('group', { name: /Slide 1/ })).toHaveAttribute('tabindex', '0');
  });

  it('tracks the motion of a page wrapped in other elements', async () => {
    const resolvers: (() => void)[] = [];
    animatePages(() => [
      runningAnimation(
        new Promise<void>(resolve => {
          resolvers.push(resolve);
        }),
        jest.fn(),
      ),
    ]);
    render(
      example({
        raw: true,
        slides: items.slice(0, 3).map(item => (
          <section key={item}>
            <CarouselPage>
              <CarouselCard aria-label={item}>{item}</CarouselCard>
            </CarouselPage>
          </section>
        )),
      }),
    );
    const viewport = screen.getByRole('tabpanel').closest('[aria-busy]');
    userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(viewport).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('tabpanel', { name: 'Page 2 of 3' })).toHaveAttribute('data-incoming');
    await act(async () => resolvers[0]());
    expect(viewport).toHaveAttribute('aria-busy', 'false');
  });

  it('clamps an uncontrolled selection when pages are removed, even down to one page', () => {
    const view = (count: number) => example({ slides: items.slice(0, count), perPage: 1 });
    const { rerender } = render(view(3));
    userEvent.click(screen.getByRole('tab', { name: 'Page 3 of 3' }));
    rerender(view(1));
    rerender(view(3));
    expect(selected()).toHaveAttribute('aria-label', 'Page 1 of 3');
  });

  it('counts a child that renders no CarouselPage as a page without managing its attributes', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { container } = render(
      example({
        raw: true,
        slides: [
          <CarouselPage key="a">
            <CarouselCard aria-label="A">A</CarouselCard>
          </CarouselPage>,
          <div key="b" data-testid="plain">
            B
          </div>,
        ],
      }),
    );
    expect(screen.getAllByRole('tab')).toHaveLength(2);
    expect(container.querySelectorAll('[data-carousel-page]')).toHaveLength(1);
    const plain = screen.getByTestId('plain');
    expect(plain).not.toHaveAttribute('role');
    expect(plain).not.toHaveAttribute('hidden');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('child 2 of 2 renders no CarouselPage'));
  });

  it('applies the carousel-managed page attributes over consumer props', () => {
    const managed = {
      id: 'custom',
      role: 'list',
      'aria-label': 'Custom',
      'aria-labelledby': 'custom-label',
      'aria-hidden': false,
      tabIndex: 3,
      hidden: false,
      inert: true,
      'data-carousel-page': 'custom',
      'data-active': 'custom',
      'data-incoming': 'custom',
      'data-outgoing': 'custom',
    } as CarouselPageProps;
    const pagesExample = (props: ExampleProps = {}) =>
      example({
        ...props,
        slides: [['A'], ['B', 'C'], ['D']].map((group, i) => (
          <CarouselPage key={i} {...managed} className={`page-${i}`} data-testid="page">
            {group.map(slide => (
              <CarouselCard key={slide} aria-label={slide}>
                {slide}
              </CarouselCard>
            ))}
          </CarouselPage>
        )),
        raw: true,
      });
    render(pagesExample());
    const [first, second, last] = screen.getAllByTestId('page');
    expect(screen.getAllByRole('tab')).toHaveLength(3);
    expect([first, second, last].map(element => element.className)).toEqual(['page-0', 'page-1', 'page-2']);
    expect([first, second, last].map(element => element.children.length)).toEqual([1, 2, 1]);
    expect(within(second).getByRole('group', { name: 'C, slide 3 of 4', hidden: true })).toHaveTextContent('C');
    expect(first).toBe(screen.getByRole('tabpanel'));
    expect(first.id).toMatch(/-page-1$/);
    expect(first).toHaveAttribute('aria-labelledby', selected().id);
    expect(first).not.toHaveAttribute('aria-label');
    expect(first).not.toHaveAttribute('tabindex');
    expect(first).not.toHaveAttribute('aria-hidden');
    expect(first).not.toHaveAttribute('hidden');
    expect(first).not.toHaveAttribute('inert');
    expect(first).toHaveAttribute('data-carousel-page', '');
    expect(first).toHaveAttribute('data-active', '');
    expect(first).not.toHaveAttribute('data-incoming');
    expect(first).not.toHaveAttribute('data-outgoing');
    expect(second).toHaveAttribute('hidden');
    expect(second).toHaveAttribute('inert');
    expect(second).toHaveAttribute('aria-hidden', 'true');
    expect(second).not.toHaveAttribute('data-active');

    userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(selected()).toHaveAttribute('aria-label', 'Page 2 of 3');
    expect(first).toHaveAttribute('inert');
    expect(first).toHaveAttribute('hidden');
    expect(second).not.toHaveAttribute('inert');
    expect(second).not.toHaveAttribute('hidden');
    expect(screen.getByRole('tabpanel')).toBe(second);

    render(pagesExample({ nav: false, buttons: false }));
    const [staticPage] = screen.getAllByTestId('page').slice(3);
    expect(staticPage).toHaveAttribute('role', 'group');
    expect(staticPage).toHaveAttribute('aria-label', 'Page 1 of 3');
    expect(staticPage).not.toHaveAttribute('aria-labelledby');
  });

  it('makes a page without cards a focus stop', () => {
    render(
      example({
        raw: true,
        slides: [
          <CarouselPage key="a" data-testid="page">
            <CarouselCard aria-label="A">A</CarouselCard>
          </CarouselPage>,
          <CarouselPage key="b" data-testid="page">
            Plain
          </CarouselPage>,
          <CarouselPage key="c" data-testid="page">
            <CarouselCard aria-label="C">C</CarouselCard>
          </CarouselPage>,
        ],
      }),
    );
    const pages = screen.getAllByTestId('page');
    expect(pages.map(page => page.getAttribute('tabindex'))).toEqual([null, '0', null]);
    // Text can't render a slide, so the slides are still numbered.
    expect(within(pages[2]).getByRole('group', { name: 'C, slide 2 of 2', hidden: true })).toBeInTheDocument();
  });

  it('renders pages with `as` and attaches each page its own ref', () => {
    const refs = [React.createRef<HTMLElement>(), React.createRef<HTMLElement>()];
    const { container } = render(
      example({
        raw: true,
        slides: refs.map((ref, i) => (
          <CarouselPage key={i} as="section" ref={ref}>
            <CarouselCard aria-label={items[i]}>{items[i]}</CarouselCard>
          </CarouselPage>
        )),
      }),
    );
    const pages = Array.from(container.querySelectorAll<HTMLElement>('[data-carousel-page]'));
    expect(pages.map(element => element.tagName)).toEqual(['SECTION', 'SECTION']);
    expect(refs.map(ref => ref.current)).toEqual(pages);
    expect(pages[1]).toHaveAttribute('inert');
  });

  it('moves reordered keyed pages instead of remounting them', () => {
    const pages = (order: string[]) =>
      order.map(key => (
        <CarouselPage key={key}>
          <CarouselCard aria-label={`${key} 1`}>
            <input aria-label={key} />
          </CarouselCard>
          <CarouselCard aria-label={`${key} 2`}>{key} 2</CarouselCard>
        </CarouselPage>
      ));
    const { rerender } = render(example({ raw: true, slides: pages(['a', 'b']) }));
    userEvent.type(screen.getByLabelText('a'), 'kept');
    rerender(example({ raw: true, slides: pages(['b', 'a']) }));
    expect(screen.getByLabelText('a', { selector: 'input' })).toHaveValue('kept');
  });

  [
    {
      part: 'pages',
      view: (ref: React.Ref<HTMLDivElement>) =>
        example({
          raw: true,
          slides: [
            <CarouselPage key="a" ref={ref}>
              <CarouselCard aria-label="A">A</CarouselCard>
            </CarouselPage>,
          ],
        }),
    },
    {
      part: 'the viewport',
      view: (ref: React.Ref<HTMLDivElement>) => example({ viewport: { ref } as CarouselViewportProps }),
    },
    {
      part: 'cards',
      view: (ref: React.Ref<HTMLDivElement>) =>
        example({
          raw: true,
          slides: [
            <CarouselPage key="a">
              <CarouselCard ref={ref} aria-label="A">
                A
              </CarouselCard>
            </CarouselPage>,
          ],
        }),
    },
  ].forEach(({ part, view }) => {
    it(`detaches consumer callback refs on ${part} with null`, () => {
      const ref = jest.fn();
      const { unmount } = render(view(ref));
      unmount();
      expect(ref.mock.calls.map(([node]) => isHTMLElement(node) || node)).toEqual([true, null]);
    });
  });

  it('renders a plain CarouselPage outside a viewport', () => {
    render(<CarouselPage data-testid="page" id="own" />);
    const page = screen.getByTestId('page');
    expect(page).toHaveAttribute('id', 'own');
    expect(page).not.toHaveAttribute('data-carousel-page');
    expect(page).not.toHaveAttribute('role');
  });

  it('preserves mount-time autofocus and calls the consumer capture handler', () => {
    const onFocusCapture = jest.fn();
    render(example({ slides: [<input key="note" autoFocus aria-label="Note" />], onFocusCapture }));
    expect(screen.getByRole('textbox')).toHaveFocus();
    expect(onFocusCapture).toHaveBeenCalledTimes(1);
  });

  it.each(['disabled', 'disabledFocusable'] as const)('honors %s for directions and playback', restriction => {
    // The arrow is a plain button: `aria-disabled` keeps it focusable, as `disabledFocusable` does for playback.
    const arrow = restriction === 'disabled' ? { disabled: true } : { 'aria-disabled': true };
    render(example({ next: { button: arrow }, autoplay: { [restriction]: true } }));
    for (const name of ['Play', 'Next']) {
      const button = screen.getByRole('button', { name });
      if (restriction === 'disabled') {
        expect(button).toBeDisabled();
      } else {
        expect(button).not.toBeDisabled();
        expect(button).toHaveAttribute('aria-disabled', 'true');
        act(() => button.focus());
        expect(button).toHaveFocus();
      }
      fireEvent.click(button);
    }
    expect(selected()).toHaveAttribute('aria-label', 'Page 1 of 3');
    expect(screen.getByRole('region')).not.toHaveAttribute('data-playing');
  });

  it.each([false, { hidden: true }, { inert: true }, { disabled: true }, { disabledFocusable: true }])(
    'stops when playback loses its usable control (%p), requiring a fresh Play',
    autoplay => {
      jest.useFakeTimers();
      const { rerender } = render(example({ autoplay: true }));
      fireEvent.click(screen.getByRole('button', { name: 'Play' }));
      expect(screen.getByRole('region')).toHaveAttribute('data-playing');
      rerender(example({ autoplay }));
      expect(screen.getByRole('region')).not.toHaveAttribute('data-playing');
      rerender(example({ autoplay: true }));
      act(() => jest.advanceTimersByTime(5000));
      expect(selected()).toHaveAttribute('aria-label', 'Page 1 of 3');
      expect(screen.getByRole('button', { name: 'Play' })).toBeVisible();
    },
  );

  it.each([
    <CarouselNav key="hidden" hidden />,
    <CarouselNav key="inert" inert />,
    <CarouselNav key="unavailable" aria-disabled="true" />,
    <CarouselNav key="empty">{() => false}</CarouselNav>,
    <CarouselNav key="missing">{i => i !== 1 && <CarouselNavButton index={i} />}</CarouselNav>,
    <CarouselNav key="disabled">{i => <CarouselNavButton index={i} disabled={i === 1} />}</CarouselNav>,
    <CarouselNav key="hidden-tab">{i => <CarouselNavButton index={i} hidden={i === 1} />}</CarouselNav>,
    <CarouselNav key="inert-tab">{i => <CarouselNavButton index={i} inert={i === 1} />}</CarouselNav>,
  ])('does not count a hidden or incomplete tablist as a route', nav => {
    const tree = (arrows: boolean) => (
      <Carousel aria-label="Notes">
        <CarouselViewport>{paged(items)}</CarouselViewport>
        {nav}
        {arrows && <CarouselPrevious />}
        {arrows && <CarouselNext />}
      </Carousel>
    );
    const { rerender } = render(tree(false));
    expect(screen.getAllByRole('group')).toHaveLength(5);
    expect(screen.queryByRole('tablist')).toBeNull();
    rerender(tree(true));
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.queryByRole('tabpanel')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('group', { name: 'Page 2 of 5' })).toBeVisible();
  });

  it.each([
    { hidden: true },
    { inert: true },
    { button: { hidden: true } },
    { button: { inert: true } },
    { button: { disabled: true } },
    { button: { 'aria-disabled': true } },
  ])('does not hide slides behind unavailable sequential controls (%p)', next => {
    render(example({ next, nav: false }));
    expect(screen.getAllByRole('group', { name: /^Slide/ })).toHaveLength(items.length);
    expect(screen.getByRole('region')).not.toHaveAttribute('data-paged');
  });

  it('ignores invalid custom selection requests without changing or announcing selection', () => {
    const onActiveIndexChange = jest.fn();
    const Custom = () => {
      const { select } = useCarouselContext();
      return (
        <button onClick={event => [0.5, NaN, -1, Infinity, items.length].forEach(i => select(i, event))}>Custom</button>
      );
    };
    render(
      <Carousel aria-label="Notes" onActiveIndexChange={onActiveIndexChange}>
        <CarouselViewport>{paged(items)}</CarouselViewport>
        <CarouselNav />
        <Custom />
      </Carousel>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Custom' }));
    expect(onActiveIndexChange).not.toHaveBeenCalled();
    expect(selected()).toHaveAttribute('aria-label', 'Page 1 of 5');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('A');
  });

  it.each([true, false])('recovers only a retiring arrow that owns focus on count change (focused: %s)', focused => {
    const { rerender } = render(example({ defaultActiveIndex: 1 }));
    act(() => (focused ? screen.getByRole('button', { name: 'Next' }) : selected()).focus());
    rerender(example({ defaultActiveIndex: 1, slides: items.slice(0, 4) }));
    expect(selected()).toHaveAttribute('aria-label', 'Page 2 of 2');
    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
    expect(focused ? screen.getByRole('group', { name: 'Slide 3 of 4' }) : selected()).toHaveFocus();
  });

  it('recovers boundary-arrow focus but preserves the activating control otherwise', () => {
    render(example());
    const next = screen.getByRole('button', { name: 'Next' });
    act(() => next.focus());
    fireEvent.click(next);
    expect(next).toHaveFocus();
    fireEvent.click(next);
    expect(screen.getByRole('group', { name: 'Slide 5 of 5' })).toHaveFocus();
    const previous = screen.getByRole('button', { name: 'Previous' });
    act(() => previous.focus());
    fireEvent.click(previous);
    expect(previous).toHaveFocus();
    fireEvent.click(previous);
    expect(screen.getByRole('group', { name: 'Slide 1 of 5' })).toHaveFocus();
  });

  it.each(['ltr', 'rtl'] as const)('handles nav direction, Home and End in %s', dir => {
    render(example({ dir }));
    act(() => selected().focus());
    fireEvent.keyDown(selected(), { key: dir === 'ltr' ? 'ArrowRight' : 'ArrowLeft' });
    expect(selected()).toHaveAttribute('aria-label', 'Page 2 of 3');
    expect(selected()).toHaveFocus();
    fireEvent.keyDown(selected(), { key: 'End' });
    expect(selected()).toHaveAttribute('aria-label', 'Page 3 of 3');
    fireEvent.keyDown(selected(), { key: 'Home' });
    expect(selected()).toHaveAttribute('aria-label', 'Page 1 of 3');
    expect(screen.getAllByRole('tab').filter(tab => tab.tabIndex === 0)).toEqual([selected()]);
  });

  it('does not intercept embedded input keys or Previous/Next button direction keys', () => {
    const keydown = jest.fn();
    render(
      example({
        perPage: 1,
        onKeyDown: keydown,
        slides: [<input key="i" aria-label="Note" />, <button key="b">More</button>],
      }),
    );
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'ArrowRight' });
    fireEvent.keyDown(screen.getByRole('button', { name: 'Next' }), { key: 'End' });
    expect(selected()).toHaveAttribute('aria-label', 'Page 1 of 2');
    expect(keydown.mock.calls.every(([event]) => !event.defaultPrevented)).toBe(true);
  });

  it('preserves controlled selection until the owner accepts a change', () => {
    const onActiveIndexChange = jest.fn();
    const { rerender } = render(example({ activeIndex: 0, onActiveIndexChange }));
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(onActiveIndexChange).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ index: 1, reason: 'next' }),
    );
    expect(selected()).toHaveAttribute('aria-label', 'Page 1 of 3');
    rerender(example({ activeIndex: 1, onActiveIndexChange }));
    expect(selected()).toHaveAttribute('aria-label', 'Page 2 of 3');
  });

  it('wraps only when circular, retaining both Previous and Next buttons', () => {
    render(example({ circular: true }));
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(selected()).toHaveAttribute('aria-label', 'Page 3 of 3');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(selected()).toHaveAttribute('aria-label', 'Page 1 of 3');
  });

  it('handles empty, single-group and static collections without controls or playback', () => {
    const { rerender } = render(example({ autoplay: true, slides: [] }));
    // Zero pages render no viewport at all.
    expect(screen.getByRole('region')).toBeEmptyDOMElement();
    rerender(example({ autoplay: true, slides: ['One'] }));
    expect(screen.queryByRole('button')).toBeNull();
    const viewportProps = { className: 'viewport', 'data-nav': '' };
    rerender(example({ buttons: false, nav: false, autoplay: true, viewport: viewportProps }));
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('tab')).toBeNull();
    expect(screen.getAllByRole('group', { name: /^Slide/ })).toHaveLength(5);
    expect(screen.getByRole('region').firstElementChild).not.toHaveAttribute('data-nav');
  });

  it('allows the buttons and nav to be omitted independently', () => {
    const { rerender } = render(example({ nav: false }));
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.getByRole('group', { name: 'Page 1 of 3' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('group', { name: 'Page 2 of 3' })).toBeVisible();
    rerender(example({ buttons: false }));
    expect(screen.queryByRole('button')).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Page 3 of 3' }));
    expect(selected()).toHaveAttribute('aria-label', 'Page 3 of 3');
  });

  it('clamps selection after removing groups and keeps separate carousel IDs', () => {
    const { rerender } = render(example({ defaultActiveIndex: 2 }));
    rerender(example({ slides: ['Only'] }));
    expect(screen.getByRole('group', { name: 'Slide 1 of 1' })).toBeVisible();
    rerender(
      <>
        {example()}
        {example({ 'aria-label': 'Other', perPage: 1, slides: ['X', 'Y'] })}
      </>,
    );
    const tabs = screen.getAllByRole('tab');
    expect(new Set(tabs.map(tab => tab.id)).size).toBe(tabs.length);
    tabs.forEach(tab => expect(tab.ownerDocument.getElementById(tab.getAttribute('aria-controls')!)).not.toBeNull());
  });

  it('starts playback only on Play, suspends on hover and stops for interaction', () => {
    jest.useFakeTimers();
    render(example({ autoplay: true, circular: true, autoplayInterval: 1000 }));
    act(() => jest.advanceTimersByTime(5000));
    expect(selected()).toHaveAttribute('aria-label', 'Page 1 of 3');
    // Entering on Play doesn't suspend the rotation it starts.
    fireEvent.pointerOver(screen.getByRole('button', { name: 'Play' }));
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(screen.getByRole('tabpanel').parentElement).toHaveAttribute('aria-live', 'off');
    act(() => jest.advanceTimersByTime(1000));
    expect(selected()).toHaveAttribute('aria-label', 'Page 2 of 3');
    fireEvent.pointerOver(screen.getByRole('tabpanel'));
    act(() => jest.advanceTimersByTime(3000));
    expect(selected()).toHaveAttribute('aria-label', 'Page 2 of 3');
    // Moving from a slide onto Pause, without leaving the carousel, keeps the suspension.
    fireEvent.pointerOver(screen.getByRole('button', { name: 'Pause' }));
    act(() => jest.advanceTimersByTime(3000));
    expect(selected()).toHaveAttribute('aria-label', 'Page 2 of 3');
    fireEvent.pointerLeave(screen.getByRole('region'));
    act(() => jest.advanceTimersByTime(999));
    expect(selected()).toHaveAttribute('aria-label', 'Page 2 of 3');
    act(() => jest.advanceTimersByTime(1));
    expect(selected()).toHaveAttribute('aria-label', 'Page 3 of 3');
    fireEvent.keyDown(selected(), { key: 'Home' });
    expect(screen.getByRole('button', { name: 'Play' })).toBeVisible();
    expect(screen.getByRole('tabpanel').parentElement).toHaveAttribute('aria-live', 'polite');
    act(() => jest.advanceTimersByTime(5000));
    expect(selected()).toHaveAttribute('aria-label', 'Page 1 of 3');
  });

  it('stops non-circular playback at the end and Play restarts at the first group', () => {
    jest.useFakeTimers();
    render(example({ autoplay: true, autoplayInterval: 1000 }));
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    act(() => jest.advanceTimersByTime(1000));
    act(() => jest.advanceTimersByTime(1000));
    expect(selected()).toHaveAttribute('aria-label', 'Page 3 of 3');
    expect(screen.getByRole('button', { name: 'Play' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(selected()).toHaveAttribute('aria-label', 'Page 1 of 3');
    act(() => jest.advanceTimersByTime(999));
    expect(selected()).toHaveAttribute('aria-label', 'Page 1 of 3');
    act(() => jest.advanceTimersByTime(1));
    expect(selected()).toHaveAttribute('aria-label', 'Page 2 of 3');
  });

  it('defers announcements and boundary focus until the page animations finish', async () => {
    const resolvers: (() => void)[] = [];
    const animations: Animation[] = [];
    const transition = jest.fn(() => {
      const animation = runningAnimation(
        new Promise<void>(resolve => {
          resolvers.push(resolve);
        }),
        jest.fn(),
      );
      animations.push(animation);
      return [animation];
    });
    animatePages(transition);
    const { container } = render(example());
    const next = screen.getByRole('button', { name: 'Next' });
    act(() => next.focus());
    fireEvent.click(next);
    expect(screen.getByRole('tabpanel').parentElement).toHaveAttribute('aria-busy', 'true');
    expect(container.querySelector('[data-outgoing]')).toHaveAttribute('inert');
    fireEvent.click(next);
    expect(next).toHaveAttribute('aria-disabled', 'true');
    expect(next).toHaveFocus();
    await act(async () => resolvers[1]());
    expect(screen.getByRole('group', { name: 'Slide 5 of 5' })).toHaveFocus();
    expect(screen.getByRole('tabpanel').parentElement).toHaveAttribute('aria-busy', 'false');
    expect(container.querySelector('[data-outgoing]')).toBeNull();
    fireEvent.click(selected());
    expect(transition).toHaveBeenCalledTimes(2);
  });

  it('marks the pages and direction only while a change runs', async () => {
    let resolve = () => undefined as void;
    animatePages(() => [
      runningAnimation(
        new Promise<void>(done => {
          resolve = done;
        }),
        jest.fn(),
      ),
    ]);
    const { container } = render(example());
    const viewport = screen.getByRole('tabpanel').parentElement!;
    const pages = () => Array.from(viewport.children);
    expect(viewport).not.toHaveAttribute('data-direction');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(viewport).toHaveAttribute('data-direction', 'next');
    expect(pages()[0]).toHaveAttribute('data-outgoing');
    expect(pages()[1]).toHaveAttribute('data-incoming');
    await act(async () => resolve());
    expect(viewport).not.toHaveAttribute('data-direction');
    expect(container.querySelector('[data-incoming], [data-outgoing]')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(viewport).toHaveAttribute('data-direction', 'previous');
    expect(pages()[0]).toHaveAttribute('data-incoming');
    await act(async () => resolve());
  });

  it('unmounts a custom arrow at a boundary, keeping its empty slot', () => {
    const seen: React.AriaAttributes['aria-disabled'][] = [];
    const track = (Component: React.ElementType, props: React.ComponentProps<'button'>) => {
      seen.push(props['aria-disabled']);
      return <Component {...props} />;
    };
    const { container } = render(example({ next: { button: { children: track } } }));
    const next = screen.getByRole('button', { name: 'Next' });
    expect(seen[seen.length - 1]).toBeUndefined();
    fireEvent.click(next);
    fireEvent.click(next);
    expect(selected()).toHaveAttribute('aria-label', 'Page 3 of 3');
    expect(next).not.toBeInTheDocument();
    const slot = container.querySelector('[data-carousel-button="next"]');
    expect(slot).toHaveAttribute('hidden');
    expect(slot).toHaveAttribute('inert');
    expect(slot).toBeEmptyDOMElement();
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(screen.getByRole('button', { name: 'Next' })).toBeInTheDocument();
    expect(seen[seen.length - 1]).toBeUndefined();
  });

  it('changes pages immediately without page animations', () => {
    animatePages(() => []);
    const { container } = render(example());
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(selected()).toHaveAttribute('aria-label', 'Page 2 of 3');
    expect(screen.getByRole('tabpanel').parentElement).toHaveAttribute('aria-busy', 'false');
    expect(container.querySelector('[data-incoming], [data-outgoing]')).toBeNull();
  });

  it('settles motion immediately on entry into a slide', () => {
    const cancel = jest.fn();
    animatePages(() => [runningAnimation(new Promise(jest.fn()), cancel)]);
    render(example());
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    const slide = screen.getByRole('group', { name: 'Slide 3 of 5' });
    act(() => slide.focus());
    expect(slide).toHaveFocus();
    expect(screen.getByRole('tabpanel').parentElement).toHaveAttribute('aria-busy', 'false');
  });

  it('honors consumer cancellation and preserves authoritative state attributes', () => {
    const next = { onClick: (event: React.MouseEvent<HTMLButtonElement>) => event.preventDefault() };
    const rootProps = { 'data-playing': '', 'data-circular': '' } as Partial<CarouselProps>;
    render(example({ ...rootProps, perPage: 1, next: { button: next } }));
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(selected()).toHaveAttribute('aria-label', 'Page 1 of 5');
    expect(screen.getByRole('region')).not.toHaveAttribute('data-playing');
    expect(screen.getByRole('region')).not.toHaveAttribute('data-circular');
  });

  it('suspends offscreen/background timers, resumes with a fresh interval and cleans up', () => {
    jest.useFakeTimers();
    const host = render(<div />);
    const doc = host.container.ownerDocument;
    const win = doc.defaultView!;
    host.unmount();
    let notify: (entries: { target: Element; isIntersecting: boolean }[]) => void = jest.fn();
    const disconnect = jest.fn();
    replaceProperty(
      win,
      'IntersectionObserver',
      jest.fn(callback => {
        let observesCarousel = false;
        return {
          observe: jest.fn((element: Element) => {
            if (element.getAttribute('role') === 'region' && element.getAttribute('aria-label') === 'Notes') {
              observesCarousel = true;
              notify = callback;
            }
          }),
          disconnect: () => {
            if (observesCarousel) {
              disconnect();
            }
          },
        };
      }),
    );
    replaceProperty(doc, 'hidden', false);
    const { unmount } = render(example({ autoplay: true, circular: true, autoplayInterval: 1000 }));
    const unrelatedObserver = new win.IntersectionObserver(() => undefined);
    unrelatedObserver.observe(doc.body);
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    act(() => jest.advanceTimersByTime(3000));
    expect(selected()).toHaveAttribute('aria-label', 'Page 1 of 3');
    const target = screen.getByRole('region');
    act(() =>
      notify([
        { target, isIntersecting: true },
        { target, isIntersecting: false },
      ]),
    );
    act(() => jest.advanceTimersByTime(3000));
    expect(selected()).toHaveAttribute('aria-label', 'Page 1 of 3');
    act(() => notify([{ target, isIntersecting: true }]));
    act(() => jest.advanceTimersByTime(500));
    replaceProperty(doc, 'hidden', true);
    fireEvent(doc, new win.Event('visibilitychange'));
    act(() => jest.advanceTimersByTime(3000));
    expect(selected()).toHaveAttribute('aria-label', 'Page 1 of 3');
    replaceProperty(doc, 'hidden', false);
    fireEvent(doc, new win.Event('visibilitychange'));
    act(() => jest.advanceTimersByTime(999));
    expect(selected()).toHaveAttribute('aria-label', 'Page 1 of 3');
    act(() => jest.advanceTimersByTime(1));
    expect(selected()).toHaveAttribute('aria-label', 'Page 2 of 3');
    act(() => notify([{ target, isIntersecting: false }]));
    act(() => jest.advanceTimersByTime(3000));
    expect(selected()).toHaveAttribute('aria-label', 'Page 2 of 3');
    unmount();
    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('renders the CarouselNav template once per group and names arrows through aria-label', () => {
    const wrapperRef = React.createRef<HTMLDivElement>();
    const buttonRef = React.createRef<HTMLButtonElement>();
    render(
      <Carousel aria-label="Notes">
        <CarouselPrevious />
        <CarouselViewport>
          {paged(
            items.map((item, i) => (
              <CarouselCard key={item} aria-label={`Slide ${i + 1} of ${items.length}`}>
                {item}
              </CarouselCard>
            )),
            2,
          )}
        </CarouselViewport>
        <CarouselNext
          ref={wrapperRef}
          data-carousel-button="previous"
          button={{ ref: buttonRef, 'aria-label': 'Suivant' }}
        />
        <CarouselNav aria-label="Pages">
          {index => <CarouselNavButton index={index} className="dot" indicator={{ className: 'mark' }} />}
        </CarouselNav>
      </Carousel>,
    );
    const tabs = within(screen.getByRole('tablist', { name: 'Pages' })).getAllByRole('tab');
    expect(tabs).toHaveLength(3);
    tabs.forEach(tab => {
      expect(tab).toHaveClass('dot');
      expect(tab.querySelector('.mark')).toHaveAttribute('aria-hidden', 'true');
    });
    expect(tabs[0]).toHaveAttribute('data-selected');
    const next = screen.getByRole('button', { name: 'Suivant' });
    expect(buttonRef.current).toBe(next);
    expect(wrapperRef.current).toBe(next.parentElement);
    expect(wrapperRef.current).toHaveAttribute('data-carousel-button', 'next');
    expect(next).toHaveAttribute('aria-controls', screen.getByRole('tabpanel').parentElement!.id);
    expect(next).not.toHaveAttribute('aria-labelledby');
    // At the first group the previous slot stays in layout but is hidden and inert.
    const previousSlot = document.querySelector('[data-carousel-button="previous"]');
    expect(previousSlot).toHaveAttribute('hidden');
    expect(previousSlot).toHaveAttribute('inert');
    expect(previousSlot).toBeEmptyDOMElement();
  });

  it('calls a CarouselNav render function once per group with its index', () => {
    const renderNavButton = jest.fn((index: number) => <CarouselNavButton index={index} data-index={index} />);
    render(
      <Carousel aria-label="Notes">
        <CarouselViewport>
          {paged(
            items.map((item, i) => (
              <CarouselCard key={item} aria-label={`Slide ${i + 1} of ${items.length}`}>
                {item}
              </CarouselCard>
            )),
            2,
          )}
        </CarouselViewport>
        <CarouselNav>{renderNavButton}</CarouselNav>
      </Carousel>,
    );
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map(tab => tab.getAttribute('data-index'))).toEqual(['0', '1', '2']);
    expect(tabs.map(tab => tab.getAttribute('aria-label'))).toEqual(['Page 1 of 3', 'Page 2 of 3', 'Page 3 of 3']);
    expect(renderNavButton).toHaveBeenCalledWith(2);
  });

  it('starts paged at the default group without replaying motion when parts register', () => {
    const transition = jest.fn(() => []);
    animatePages(transition);
    render(example({ defaultActiveIndex: 2 }));
    expect(selected()).toHaveAttribute('aria-label', 'Page 3 of 3');
    expect(screen.getByRole('tabpanel').parentElement).toHaveAttribute('aria-busy', 'false');
    expect(transition).not.toHaveBeenCalled();
  });

  it('labels slides with the full total in the server render', () => {
    const html = renderToString(example({ perPage: 1 }));
    items.forEach((_, i) => expect(html).toContain(`aria-label="Slide ${i + 1} of 5"`));
  });

  it('calls consumer focus, blur and pointer callbacks on the arrow buttons once', () => {
    const button = { onFocus: jest.fn(), onBlur: jest.fn(), onPointerEnter: jest.fn(), onPointerLeave: jest.fn() };
    render(example({ next: { button } }));
    const next = screen.getByRole('button', { name: 'Next' });
    fireEvent.pointerEnter(next);
    fireEvent.pointerLeave(next);
    act(() => next.focus());
    act(() => next.blur());
    Object.values(button).forEach(callback => expect(callback).toHaveBeenCalledTimes(1));
  });

  it.each(['previous', 'next'] as const)('keeps the collection static with only a non-circular %s arrow', kind => {
    const arrow = kind === 'previous' ? <CarouselPrevious /> : <CarouselNext />;
    const carousel = (circular: boolean) => (
      <Carousel aria-label="Notes" circular={circular} getSlideLabel={slideLabel}>
        {kind === 'previous' && arrow}
        <CarouselViewport>
          {paged(
            items.map(item => <CarouselCard key={item}>{item}</CarouselCard>),
            2,
          )}
        </CarouselViewport>
        {kind === 'next' && arrow}
      </Carousel>
    );
    const { rerender } = render(carousel(false));
    expect(screen.getByRole('region')).not.toHaveAttribute('data-paged');
    expect(screen.queryByRole('button')).toBeNull();
    screen.getAllByRole('group', { name: /^Slide/ }).forEach(slide => expect(slide).toBeVisible());
    // Wrapping lets one arrow reach every group.
    rerender(carousel(true));
    expect(screen.getByRole('region')).toHaveAttribute('data-paged');
    const button = screen.getByRole('button', { name: kind === 'previous' ? 'Previous' : 'Next' });
    fireEvent.click(button);
    expect(screen.getByRole('group', { name: kind === 'previous' ? 'Page 3 of 3' : 'Page 2 of 3' })).toBeVisible();
  });

  it('moves nav keys from the focused tab when a controlled owner ignores changes', () => {
    const onActiveIndexChange = jest.fn();
    render(example({ activeIndex: 0, onActiveIndexChange }));
    const tabs = screen.getAllByRole('tab');
    act(() => tabs[0].focus());
    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(tabs[1]).toHaveFocus();
    fireEvent.keyDown(tabs[1], { key: 'ArrowRight' });
    expect(tabs[2]).toHaveFocus();
    expect(onActiveIndexChange.mock.calls.map(([, data]) => data.index)).toEqual([1, 2]);
    expect(selected()).toBe(tabs[0]);
  });

  it('keeps autoplay requesting when a controlled owner declines a change', () => {
    jest.useFakeTimers();
    const onActiveIndexChange = jest.fn();
    render(example({ autoplay: true, circular: true, autoplayInterval: 1000, activeIndex: 0, onActiveIndexChange }));
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    act(() => jest.advanceTimersByTime(1000));
    expect(onActiveIndexChange).toHaveBeenCalledTimes(1);
    act(() => jest.advanceTimersByTime(1000));
    expect(onActiveIndexChange).toHaveBeenCalledTimes(2);
    expect(onActiveIndexChange.mock.calls.every(([, data]) => data.index === 1 && data.reason === 'autoplay')).toBe(
      true,
    );
    expect(screen.getByRole('button', { name: 'Pause' })).toBeVisible();
    expect(selected()).toHaveAttribute('aria-label', 'Page 1 of 3');
  });

  it('recovers boundary-arrow focus inside a shadow root', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    const container = document.createElement('div');
    shadowRoot.appendChild(container);
    const { unmount } = render(example(), { container });
    // Accessible names via aria-labelledby don't resolve inside a shadow root in jsdom; query by attribute.
    const next = container.querySelector<HTMLElement>('[data-carousel-action="next"]')!;
    act(() => next.focus());
    fireEvent.click(next);
    expect(shadowRoot.activeElement).toBe(next);
    fireEvent.click(next);
    expect(shadowRoot.activeElement).toBe(container.querySelector('[aria-label="Slide 5 of 5"]'));
    unmount();
    host.remove();
  });

  it('ignores focus in another carousel when recovering boundary focus', () => {
    jest.useFakeTimers();
    render(
      <>
        {example({ autoplay: true, autoplayInterval: 1000 })}
        {example({ 'aria-label': 'Other' })}
      </>,
    );
    const [, otherRegion] = screen.getAllByRole('region');
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    const otherNext = within(otherRegion).getByRole('button', { name: 'Next' });
    act(() => otherNext.focus());
    act(() => jest.advanceTimersByTime(1000));
    act(() => jest.advanceTimersByTime(1000));
    expect(screen.getAllByRole('tab', { selected: true })[0]).toHaveAttribute('aria-label', 'Page 3 of 3');
    expect(otherNext).toHaveFocus();
  });

  describe('with a nested carousel', () => {
    // The inner carousel has two groups and the outer three, so their selected tabs are told apart by label.
    const inner = (props: ExampleProps = {}) => example({ 'aria-label': 'Inner', slides: items.slice(0, 4), ...props });
    const nested = (props: Partial<CarouselProps> = {}, header?: React.ReactNode) => (
      <Carousel aria-label="Outer" circular autoplayInterval={1000} {...props}>
        <CarouselAutoplayButton />
        {header}
        <CarouselPrevious />
        <CarouselViewport>
          <CarouselPage>
            <CarouselCard aria-label="One">{inner({ autoplay: true })}</CarouselCard>
          </CarouselPage>
          <CarouselPage>
            <CarouselCard aria-label="Two">Two</CarouselCard>
          </CarouselPage>
          <CarouselPage>
            <CarouselCard aria-label="Three">Three</CarouselCard>
          </CarouselPage>
        </CarouselViewport>
        <CarouselNext />
        <CarouselNav />
      </Carousel>
    );
    const outerSelected = () =>
      screen.getAllByRole('tab', { selected: true }).find(tab => tab.getAttribute('aria-label')?.endsWith('of 3'));
    const outerPause = () => screen.getByRole('button', { name: 'Pause' });
    // Document order: the outer Play comes before the one inside its first slide.
    const outerPlay = () => screen.getAllByRole('button', { name: 'Play' })[0];
    const innerPlay = () => screen.getAllByRole('button', { name: 'Play' }).at(-1)!;

    it('treats the inner playback control as content: hover suspends the outer rotation', () => {
      jest.useFakeTimers();
      render(nested());
      fireEvent.click(outerPlay());
      expect(innerPlay()).not.toBe(outerPause());
      // The outer carousel's own Pause stays exempt from suspension and interruption.
      fireEvent.pointerOver(outerPause());
      act(() => outerPause().focus());
      fireEvent.keyDown(outerPause(), { key: 'Tab' });
      act(() => jest.advanceTimersByTime(1000));
      expect(outerSelected()).toHaveAttribute('aria-label', 'Page 2 of 3');
      fireEvent.click(screen.getByRole('tab', { name: 'Page 1 of 3' }));
      fireEvent.click(outerPlay());
      fireEvent.pointerOver(innerPlay());
      act(() => jest.advanceTimersByTime(3000));
      expect(outerSelected()).toHaveAttribute('aria-label', 'Page 1 of 3');
      expect(outerPause()).toBeVisible();
      fireEvent.pointerLeave(screen.getByRole('region', { name: 'Outer' }));
      act(() => jest.advanceTimersByTime(1000));
      expect(outerSelected()).toHaveAttribute('aria-label', 'Page 2 of 3');
    });

    // jsdom doesn't deliver pointerdown to React; the Cypress suite covers pointer activation.
    it.each(['focus', 'keyDown'] as const)(
      'treats the inner playback control as content: %s stops the outer rotation',
      interaction => {
        jest.useFakeTimers();
        render(nested());
        fireEvent.click(outerPlay());
        expect(outerPause()).toBeVisible();
        const target = innerPlay();
        if (interaction === 'focus') {
          act(() => target.focus());
        } else {
          fireEvent.keyDown(target, { key: 'Enter' });
        }
        expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
        act(() => jest.advanceTimersByTime(5000));
        expect(outerSelected()).toHaveAttribute('aria-label', 'Page 1 of 3');
      },
    );

    it("doesn't take a nested carousel's Next button as its own boundary anchor", () => {
      // A nested carousel outside the outer viewport, but inside its root.
      const header = inner({ nav: false });
      const { rerender } = render(nested({ circular: false, activeIndex: 0 }, header));
      const innerNext = screen.getAllByRole('button', { name: 'Next' })[0];
      act(() => innerNext.focus());
      rerender(nested({ circular: false, activeIndex: 2 }, header));
      expect(outerSelected()).toHaveAttribute('aria-label', 'Page 3 of 3');
      expect(innerNext).toHaveFocus();
    });
  });

  describe('with render-callback controls that rewrite aria-controls but forward the ref', () => {
    const rewrite = (Component: React.ElementType, props: object) => <Component {...props} aria-controls="elsewhere" />;

    it('keeps its own playback control exempt', () => {
      jest.useFakeTimers();
      render(example({ autoplay: { children: rewrite }, circular: true, autoplayInterval: 1000 }));
      fireEvent.click(screen.getByRole('button', { name: 'Play' }));
      const pause = screen.getByRole('button', { name: 'Pause' });
      expect(pause).toHaveAttribute('aria-controls', 'elsewhere');
      fireEvent.pointerOver(pause);
      act(() => pause.focus());
      fireEvent.keyDown(pause, { key: 'Tab' });
      expect(screen.getByRole('button', { name: 'Pause' })).toBe(pause);
      act(() => jest.advanceTimersByTime(1000));
      expect(selected()).toHaveAttribute('aria-label', 'Page 2 of 3');
    });

    it('keeps its own Next button as the boundary focus anchor through motion', async () => {
      const resolvers: (() => void)[] = [];
      const transition = jest.fn(() => [
        runningAnimation(
          new Promise<void>(resolve => {
            resolvers.push(resolve);
          }),
          jest.fn(),
        ),
      ]);
      animatePages(transition);
      render(example({ next: { button: { children: rewrite } }, defaultActiveIndex: 1 }));
      const next = document.querySelector<HTMLElement>('[data-carousel-action="next"]')!;
      expect(next).toHaveAttribute('aria-controls', 'elsewhere');
      act(() => next.focus());
      fireEvent.click(next);
      // The anchor stays focused and shown until the motion settles, then focus recovers into the last group.
      expect(screen.getByRole('tabpanel').parentElement).toHaveAttribute('aria-busy', 'true');
      expect(next).toHaveFocus();
      await act(async () => resolvers[0]());
      expect(screen.getByRole('group', { name: 'Slide 5 of 5' })).toHaveFocus();
    });
  });

  it('uses the computed direction instead of writing one, mirroring nav keys', () => {
    // jsdom doesn't inherit `direction`; Carousel.cy.tsx covers an inherited `dir="rtl"` in a real browser.
    render(example({ style: { direction: 'rtl' } }));
    expect(screen.getByRole('region')).not.toHaveAttribute('dir');
    act(() => selected().focus());
    fireEvent.keyDown(selected(), { key: 'ArrowLeft' });
    expect(selected()).toHaveAttribute('aria-label', 'Page 2 of 3');
    fireEvent.keyDown(selected(), { key: 'ArrowRight' });
    expect(selected()).toHaveAttribute('aria-label', 'Page 1 of 3');
  });

  it('keeps a running transition through a parent re-render', async () => {
    let resolve = () => undefined as void;
    const calls = jest.fn();
    animatePages(() => {
      calls();
      const finished = new Promise<void>(done => {
        resolve = done;
      });
      return [runningAnimation(finished, jest.fn())];
    });
    const { rerender } = render(example({ 'aria-label': 'Notes' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    rerender(example({ 'aria-label': 'Notes again' }));
    expect(calls).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('tabpanel').parentElement).toHaveAttribute('aria-busy', 'true');
    await act(async () => resolve());
    expect(screen.getByRole('tabpanel').parentElement).toHaveAttribute('aria-busy', 'false');
  });

  it('does not announce a static collection', () => {
    const { rerender } = render(example({ buttons: false, nav: false }));
    const viewport = screen.getByRole('region').firstElementChild!;
    expect(viewport).toHaveAttribute('aria-live', 'off');
    rerender(example());
    expect(viewport).toHaveAttribute('aria-live', 'polite');
    // The page that becomes visible is announced; a change inside it (a toggled button) reads only that change.
    expect(viewport).not.toHaveAttribute('aria-atomic');
  });

  it.each([true, false])('recovers boundary focus into plain slides (tabbable content: %s)', tabbable => {
    render(
      <Carousel aria-label="Notes">
        <CarouselPrevious />
        <CarouselViewport>
          {paged(
            items.map(item => <div key={item}>{tabbable ? <button>Open {item}</button> : item}</div>),
            2,
          )}
        </CarouselViewport>
        <CarouselNext />
      </Carousel>,
    );
    const next = screen.getByRole('button', { name: 'Next' });
    if (tabbable) {
      // jsdom has no layout. Supply the visibility measurements used by the shared focus finder.
      const button = screen.getByText('Open E');
      replaceProperty(button, 'offsetParent', button.parentElement);
      jest
        .spyOn(button.ownerDocument.body, 'getBoundingClientRect')
        .mockReturnValue({ width: 100, height: 100 } as DOMRect);
    }
    act(() => next.focus());
    fireEvent.click(next);
    fireEvent.click(next);
    if (tabbable) {
      expect(screen.getByRole('button', { name: 'Open E' })).toHaveFocus();
    } else {
      const page = screen.getByRole('group', { name: 'Page 3 of 3' });
      expect(page).toHaveFocus();
      expect(page).toHaveAttribute('tabindex', '-1');
      act(() => screen.getByRole('button', { name: 'Previous' }).focus());
      expect(page).not.toHaveAttribute('tabindex');
    }
  });

  it('prefers the computed direction over a Provider direction the DOM does not reflect', () => {
    render(<Provider dir="rtl">{example({ style: { direction: 'ltr' } })}</Provider>);
    act(() => selected().focus());
    fireEvent.keyDown(selected(), { key: 'ArrowRight' });
    expect(selected()).toHaveAttribute('aria-label', 'Page 2 of 3');
  });

  it('keeps non-circular playback requesting while an owner declines the last group', () => {
    jest.useFakeTimers();
    const onActiveIndexChange = jest.fn();
    render(example({ autoplay: true, autoplayInterval: 1000, activeIndex: 1, onActiveIndexChange }));
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    act(() => jest.advanceTimersByTime(1000));
    expect(onActiveIndexChange).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Pause' })).toBeVisible();
    act(() => jest.advanceTimersByTime(1000));
    expect(onActiveIndexChange).toHaveBeenCalledTimes(2);
    expect(onActiveIndexChange.mock.calls.every(([, data]) => data.index === 2)).toBe(true);
    expect(selected()).toHaveAttribute('aria-label', 'Page 2 of 3');
  });

  it('keeps a nav-only session when adding a page with its operable tab in the same commit', () => {
    jest.useFakeTimers();
    const props = { buttons: false, autoplay: true, autoplayInterval: 1000, defaultActiveIndex: 1 };
    const { rerender } = render(example(props));
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    rerender(example({ ...props, slides: [...items, 'F', 'G'] }));
    expect(selected()).toHaveAttribute('aria-label', 'Page 2 of 4');
    expect(screen.getByRole('button', { name: 'Pause' })).toBeVisible();
    act(() => jest.advanceTimersByTime(1000));
    expect(selected()).toHaveAttribute('aria-label', 'Page 3 of 4');
  });

  it('retries a controlled restart until accepted, then waits a full interval', () => {
    jest.useFakeTimers();
    const onActiveIndexChange = jest.fn();
    const props = { autoplay: true, autoplayInterval: 1000, onActiveIndexChange };
    const { rerender } = render(example({ ...props, activeIndex: 2 }));
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    act(() => jest.advanceTimersByTime(1000));
    expect(onActiveIndexChange.mock.calls.map(([, data]) => data.index)).toEqual([0, 0]);
    act(() => jest.advanceTimersByTime(500));
    rerender(example({ ...props, activeIndex: 0 }));
    act(() => jest.advanceTimersByTime(999));
    expect(onActiveIndexChange).toHaveBeenCalledTimes(2);
    act(() => jest.advanceTimersByTime(1));
    expect(onActiveIndexChange.mock.calls.map(([, data]) => data.index)).toEqual([0, 0, 1]);
  });

  it('makes only a tab panel without a CarouselCard a tab stop', () => {
    const markup = renderToString(
      <Carousel aria-label="Notes">
        <CarouselViewport>{paged(['First', 'Second'])}</CarouselViewport>
        <CarouselNav />
      </Carousel>,
    );
    expect(markup).not.toContain('tabindex="0"');
    const tree = (cards: boolean) => (
      <Carousel aria-label="Notes">
        <CarouselViewport>
          <CarouselPage>
            {cards ? <CarouselCard aria-label="First">First</CarouselCard> : <button>First</button>}
          </CarouselPage>
          <CarouselPage>Second</CarouselPage>
        </CarouselViewport>
        <CarouselNav />
      </Carousel>
    );
    const { rerender } = render(tree(false));
    const panels = () => Array.from(document.querySelectorAll('[data-carousel-page]'));
    // Content isn't inspected: a panel without a card is a tab stop even if a slide holds a button.
    expect(panels().map(panel => panel.getAttribute('tabindex'))).toEqual(['0', '0']);
    rerender(tree(true));
    expect(panels().map(panel => panel.getAttribute('tabindex'))).toEqual([null, '0']);
    rerender(example());
    expect(panels().every(panel => !panel.hasAttribute('tabindex'))).toBe(true);
    rerender(example({ nav: false, slides: ['A', 'B'] }));
    expect(panels().every(panel => !panel.hasAttribute('tabindex'))).toBe(true);
  });

  it('keeps the panel fallback tab stop when its only card cannot take focus', () => {
    const tree = (card: Partial<React.ComponentProps<typeof CarouselCard>>) => (
      <Carousel aria-label="Notes">
        <CarouselViewport>
          <CarouselPage>
            <CarouselCard aria-label="First" {...card}>
              First
            </CarouselCard>
          </CarouselPage>
          <CarouselPage>
            <CarouselCard aria-label="Second">Second</CarouselCard>
          </CarouselPage>
        </CarouselViewport>
        <CarouselNav />
      </Carousel>
    );
    const firstPanel = () => document.querySelector('[data-carousel-page]');
    const { rerender } = render(tree({}));
    expect(firstPanel()).not.toHaveAttribute('tabindex');
    rerender(tree({ tabIndex: -1 }));
    expect(firstPanel()).toHaveAttribute('tabindex', '0');
    rerender(tree({ hidden: true }));
    expect(firstPanel()).toHaveAttribute('tabindex', '0');
    rerender(tree({}));
    expect(firstPanel()).not.toHaveAttribute('tabindex');
  });

  it('lets a card localize its role description', () => {
    render(
      <Carousel aria-label="Notes">
        <CarouselViewport>
          <CarouselPage>
            <CarouselCard aria-label="First" aria-roledescription="diapositive">
              First
            </CarouselCard>
            <CarouselCard aria-label="Second">Second</CarouselCard>
          </CarouselPage>
        </CarouselViewport>
      </Carousel>,
    );
    const [first, second] = Array.from(document.querySelectorAll('[data-carousel-card]'));
    expect(first).toHaveAttribute('aria-roledescription', 'diapositive');
    expect(second).toHaveAttribute('aria-roledescription', 'slide');
    expect(first).toHaveAttribute('role', 'group');
  });

  it('moves focus to the selected tab when the focused tab is removed from a nav that stays complete', () => {
    const Collection = ({ count }: { count: number }) => (
      <Carousel aria-label="Notes" defaultActiveIndex={2}>
        <CarouselViewport>
          {['First', 'Second', 'Third'].slice(0, count).map(text => (
            <CarouselPage key={text}>
              <CarouselCard aria-label={text}>{text}</CarouselCard>
            </CarouselPage>
          ))}
        </CarouselViewport>
        <CarouselNav />
      </Carousel>
    );
    const { rerender } = render(<Collection count={3} />);
    act(() => screen.getAllByRole('tab')[2].focus());
    rerender(<Collection count={2} />);
    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(2);
    expect(tabs[1]).toHaveAttribute('aria-selected', 'true');
    expect(tabs[1]).toHaveFocus();
  });

  it('leaves outside focus alone when a tab is removed from a nav that stays complete', () => {
    const Collection = ({ count }: { count: number }) => (
      <>
        <button>Outside</button>
        <Carousel aria-label="Notes" defaultActiveIndex={2}>
          <CarouselViewport>
            {['First', 'Second', 'Third'].slice(0, count).map(text => (
              <CarouselPage key={text}>
                <CarouselCard aria-label={text}>{text}</CarouselCard>
              </CarouselPage>
            ))}
          </CarouselViewport>
          <CarouselNav />
        </Carousel>
      </>
    );
    const { rerender } = render(<Collection count={3} />);
    act(() => screen.getAllByRole('tab')[2].focus());
    act(() => screen.getByText('Outside').focus());
    rerender(<Collection count={2} />);
    expect(screen.getByText('Outside')).toHaveFocus();
  });

  it('recovers focus that the browser drops from a hidden outgoing group after a controlled change', () => {
    // Stands in for a browser that drops focus from newly hidden content before the carousel settles.
    const FocusFixup = () => {
      useIsomorphicLayoutEffect(() => {
        const active = document.activeElement as HTMLElement | null;
        if (active?.closest('[hidden]')) {
          active.blur();
        }
      });
      return null;
    };
    const controlled = (activeIndex: number) => (
      <>
        <button>Outside</button>
        <Carousel aria-label="Notes" activeIndex={activeIndex} getSlideLabel={slideLabel}>
          <CarouselViewport>
            <CarouselPage>
              <CarouselCard>
                <input aria-label="First" />
              </CarouselCard>
            </CarouselPage>
            <CarouselPage>
              <CarouselCard>
                <input aria-label="Second" />
              </CarouselCard>
            </CarouselPage>
            <CarouselPage>
              <CarouselCard>
                <input aria-label="Third" />
              </CarouselCard>
            </CarouselPage>
          </CarouselViewport>
          <CarouselNav />
          <FocusFixup />
        </Carousel>
      </>
    );
    const { rerender } = render(controlled(0));
    act(() => screen.getByRole('textbox', { name: 'First' }).focus());
    rerender(controlled(1));
    expect(screen.getByRole('group', { name: 'Slide 2 of 3' })).toHaveFocus();
    act(() => screen.getByRole('button', { name: 'Outside' }).focus());
    rerender(controlled(2));
    expect(screen.getByRole('button', { name: 'Outside' })).toHaveFocus();
  });

  describe('slide positions', () => {
    it('names each direct card with its position among all slides, and its own name', () => {
      render(
        <Carousel aria-label="Notes">
          <CarouselViewport>
            <CarouselPage>
              <CarouselCard>A</CarouselCard>
              <CarouselCard aria-label="Meadow">B</CarouselCard>
            </CarouselPage>
            <>
              <CarouselPage>
                <CarouselCard aria-labelledby="coast">C</CarouselCard>
              </CarouselPage>
            </>
          </CarouselViewport>
          <span id="coast">Coast</span>
          <CarouselNav />
        </Carousel>,
      );
      expect(screen.getByText('A')).toHaveAttribute('aria-label', '1 of 3');
      expect(screen.getByText('B')).toHaveAttribute('aria-label', '2 of 3: Meadow');
      // A consumer's aria-labelledby names the card entirely.
      expect(screen.getByText('C')).not.toHaveAttribute('aria-label');
      expect(screen.getByText('C')).toHaveAttribute('aria-labelledby', 'coast');
    });

    it('numbers slides in the server render and localizes the label', () => {
      const html = renderToString(
        <Carousel aria-label="Notes" getSlideLabel={(position, total) => `${position} / ${total}`}>
          <CarouselViewport>
            {paged(['A', 'B', 'C'].map(item => <CarouselCard key={item}>{item}</CarouselCard>))}
          </CarouselViewport>
        </Carousel>,
      );
      ['1 / 3', '2 / 3', '3 / 3'].forEach(label => expect(html).toContain(`aria-label="${label}"`));
    });

    it("leaves cards unnumbered when it can't see every slide, and warns about unnamed ones", () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
      const NoteCard = (props: { children: React.ReactNode }) => <CarouselCard {...props} />;
      render(
        <Carousel aria-label="Notes">
          <CarouselViewport>
            <CarouselPage>
              <CarouselCard>A</CarouselCard>
            </CarouselPage>
            <CarouselPage>
              <NoteCard>B</NoteCard>
            </CarouselPage>
          </CarouselViewport>
          <CarouselNav />
        </Carousel>,
      );
      // A total that missed a slide would be wrong, so no card is numbered.
      expect(screen.getByText('A')).not.toHaveAttribute('aria-label');
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('CarouselCard: this card has no slide position'));
    });

    it('keeps data-carousel-card, which focus recovery relies on', () => {
      render(
        example({
          raw: true,
          slides: [
            <CarouselPage key="a">
              <CarouselCard {...({ 'data-carousel-card': undefined } as object)}>A</CarouselCard>
            </CarouselPage>,
          ],
        }),
      );
      expect(screen.getByText('A')).toHaveAttribute('data-carousel-card', '');
    });
  });

  describe('page structure', () => {
    it('treats a CarouselPage nested in a page as an ordinary element', () => {
      const { container } = render(
        example({
          raw: true,
          slides: [
            <CarouselPage key="a">
              <CarouselPage data-testid="inner">
                <CarouselCard aria-label="A">A</CarouselCard>
              </CarouselPage>
            </CarouselPage>,
            <CarouselPage key="b">
              <CarouselCard aria-label="B">B</CarouselCard>
            </CarouselPage>,
          ],
        }),
      );
      const inner = screen.getByTestId('inner');
      expect(inner).not.toHaveAttribute('id');
      expect(inner).not.toHaveAttribute('data-carousel-page');
      expect(container.querySelectorAll('[id$="-page-1"]')).toHaveLength(1);
      expect(screen.getAllByRole('tabpanel')).toHaveLength(1);
    });

    it("doesn't count a nested carousel's cards as the outer page's", () => {
      jest.spyOn(console, 'warn').mockImplementation(() => undefined);
      render(
        example({
          raw: true,
          slides: [
            <CarouselPage key="a" data-testid="outer">
              <Carousel aria-label="Inner">
                <CarouselViewport>
                  <CarouselCard aria-label="X">X</CarouselCard>
                </CarouselViewport>
              </Carousel>
            </CarouselPage>,
            <CarouselPage key="b">
              <CarouselCard aria-label="B">B</CarouselCard>
            </CarouselPage>,
          ],
        }),
      );
      // The outer page has no card of its own, so it is the tab panel's focus stop.
      expect(screen.getByTestId('outer')).toHaveAttribute('tabindex', '0');
    });

    it('warns when a viewport child renders more than one CarouselPage', () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
      const TwoPages = () => (
        <>
          <CarouselPage>
            <CarouselCard aria-label="A">A</CarouselCard>
          </CarouselPage>
          <CarouselPage>
            <CarouselCard aria-label="B">B</CarouselCard>
          </CarouselPage>
        </>
      );
      render(
        example({
          raw: true,
          slides: [
            <TwoPages key="a" />,
            <CarouselPage key="b">
              <CarouselCard aria-label="C">C</CarouselCard>
            </CarouselPage>,
          ],
        }),
      );
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('child 1 renders more than one CarouselPage'));
    });

    it('leaves the second page of a child that renders two as ordinary content', () => {
      jest.spyOn(console, 'warn').mockImplementation(() => undefined);
      const TwoPages = () => (
        <>
          <CarouselPage data-testid="first">
            <CarouselCard aria-label="A">A</CarouselCard>
          </CarouselPage>
          <CarouselPage data-testid="second">
            <CarouselCard aria-label="B">B</CarouselCard>
          </CarouselPage>
        </>
      );
      render(example({ raw: true, slides: [<TwoPages key="a" />, <CarouselPage key="b">C</CarouselPage>] }));
      expect(screen.getByTestId('first')).toHaveAttribute('role', 'tabpanel');
      const second = screen.getByTestId('second');
      expect(second).not.toHaveAttribute('id');
      expect(second).not.toHaveAttribute('role');
      expect(screen.getAllByRole('tabpanel', { hidden: true })).toHaveLength(2);
    });

    it('keeps an uncontrolled selection while the viewport is away', () => {
      const carousel = (shown: boolean) => (
        <Carousel aria-label="Notes">
          {shown && (
            <CarouselViewport>
              {paged(
                items.map(item => <CarouselCard key={item}>{item}</CarouselCard>),
                2,
              )}
            </CarouselViewport>
          )}
          <CarouselNav />
        </Carousel>
      );
      const { rerender } = render(carousel(true));
      userEvent.click(screen.getByRole('tab', { name: 'Page 3 of 3' }));
      rerender(carousel(false));
      rerender(carousel(true));
      expect(selected()).toHaveAttribute('aria-label', 'Page 3 of 3');
    });

    it('marks the server render pending, with the requested page active', () => {
      const markup = example({ defaultActiveIndex: 1 });
      const doc = new DOMParser().parseFromString(renderToString(markup), 'text/html');
      expect(doc.querySelector('[role="region"]')?.getAttribute('data-pending')).toBe('');
      const active = Array.from(doc.querySelectorAll('[data-carousel-page][data-active]'));
      expect(active.map(page => page.id.replace(/.*-page-/, ''))).toEqual(['2']);
      // Pages aren't hidden until the carousel knows it pages.
      expect(doc.querySelectorAll('[data-carousel-page][hidden]').length).toBe(0);

      render(markup);
      expect(screen.getByRole('region')).not.toHaveAttribute('data-pending');
      expect(selected()).toHaveAttribute('aria-label', 'Page 2 of 3');
    });
  });

  describe('CarouselNavButton index', () => {
    it('takes its index from the nav', () => {
      render(
        <Carousel aria-label="Notes">
          <CarouselViewport>
            {paged(['A', 'B'].map(item => <CarouselCard key={item}>{item}</CarouselCard>))}
          </CarouselViewport>
          <CarouselNav>{() => <CarouselNavButton />}</CarouselNav>
        </Carousel>,
      );
      expect(screen.getAllByRole('tab').map(tab => tab.getAttribute('aria-label'))).toEqual([
        'Page 1 of 2',
        'Page 2 of 2',
      ]);
      userEvent.click(screen.getByRole('tab', { name: 'Page 2 of 2' }));
      expect(selected()).toHaveAttribute('aria-label', 'Page 2 of 2');
    });

    it('warns when an index is out of range, which leaves the collection static', () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
      render(
        <Carousel aria-label="Notes">
          <CarouselViewport>
            {paged(['A', 'B'].map(item => <CarouselCard key={item}>{item}</CarouselCard>))}
          </CarouselViewport>
          <CarouselNav>{index => <CarouselNavButton index={index + 1} />}</CarouselNav>
        </Carousel>,
      );
      expect(screen.getByRole('region')).not.toHaveAttribute('data-paged');
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('has index 2, but there are 2 pages'));
    });
  });

  describe('with reduced motion', () => {
    const mockReducedMotion = (initial: boolean) => {
      let matches = initial;
      const listeners = new Set<() => void>();
      replaceProperty(window, 'matchMedia', (query: string) => ({
        media: query,
        get matches() {
          return matches;
        },
        addEventListener: (_: string, listener: () => void) => listeners.add(listener),
        removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
      }));
      return (value: boolean) =>
        act(() => {
          matches = value;
          listeners.forEach(listener => listener());
        });
    };

    it('shows autoplay as unavailable and never plays', () => {
      mockReducedMotion(true);
      render(example({ autoplay: { reducedMotionLabel: 'No autoplay' } }));
      const button = screen.getByRole('button', { name: 'No autoplay' });
      expect(button).toHaveAttribute('aria-disabled', 'true');
      expect(button).toHaveAttribute('data-reduced-motion', '');
      fireEvent.click(button);
      expect(screen.getByRole('region')).not.toHaveAttribute('data-playing');
    });

    it('stops playback when the preference turns on, without restarting when it clears', () => {
      const setReducedMotion = mockReducedMotion(false);
      render(example({ autoplay: true }));
      fireEvent.click(screen.getByRole('button', { name: 'Play' }));
      expect(screen.getByRole('region')).toHaveAttribute('data-playing');
      setReducedMotion(true);
      expect(screen.getByRole('region')).not.toHaveAttribute('data-playing');
      expect(screen.getByRole('button', { name: 'Autoplay unavailable (reduced motion)' })).toBeInTheDocument();
      setReducedMotion(false);
      expect(screen.getByRole('region')).not.toHaveAttribute('data-playing');
      expect(screen.getByRole('button', { name: 'Play' })).not.toHaveAttribute('aria-disabled');
    });
  });

  it('can be named by aria-labelledby instead of aria-label', () => {
    render(
      <>
        <h2 id="carousel-title">Field notes</h2>
        <Carousel aria-labelledby="carousel-title">
          <CarouselViewport>{paged(['A'])}</CarouselViewport>
        </Carousel>
      </>,
    );
    expect(screen.getByRole('region', { name: 'Field notes' })).toHaveAttribute('aria-roledescription', 'carousel');
    // @ts-expect-error A carousel needs aria-label or aria-labelledby.
    expect(() => render(<Carousel />)).not.toThrow();
  });

  describe('adversarial regressions', () => {
    const keyed = (keys: string[]) =>
      keys.map(key => (
        <CarouselPage key={key} data-k={key}>
          <CarouselCard aria-label={`card ${key}`}>{key}</CarouselCard>
        </CarouselPage>
      ));
    const shown = () =>
      Array.from(document.querySelectorAll('[data-k]:not([hidden])')).map(page => page.getAttribute('data-k'));

    it.each([NaN, 1.5])('treats activeIndex %p as a whole page', value => {
      render(example({ activeIndex: value, slides: ['A', 'B', 'C'], perPage: 1 }));
      expect(
        screen.getByRole('tab', { selected: true, name: Number.isNaN(value) ? 'Page 1 of 3' : 'Page 2 of 3' }),
      ).toBeInTheDocument();
      expect(screen.getAllByRole('tabpanel', { hidden: true }).filter(page => !page.hidden)).toHaveLength(1);
    });

    it('keeps defaultActiveIndex until its page arrives', () => {
      const { rerender } = render(example({ raw: true, defaultActiveIndex: 3, slides: keyed(['a']) }));
      rerender(example({ raw: true, defaultActiveIndex: 3, slides: keyed(['a', 'b', 'c', 'd', 'e']) }));
      expect(shown()).toEqual(['d']);
      // A shown page that is removed still clamps, and growing back doesn't return to it.
      rerender(example({ raw: true, defaultActiveIndex: 3, slides: keyed(['a', 'b']) }));
      expect(shown()).toEqual(['b']);
      rerender(example({ raw: true, defaultActiveIndex: 3, slides: keyed(['a', 'b', 'c', 'd', 'e']) }));
      expect(shown()).toEqual(['b']);
    });

    it.each([
      ['the last page', ['a', 'b'], /^card b/],
      ['a page at the selected index', ['a', 'c'], /^card c/],
    ])('moves focus to the selected page when %s is removed while focused', (_, after, name) => {
      const { rerender } = render(example({ raw: true, defaultActiveIndex: 1, slides: keyed(['a', 'b', 'c']) }));
      const focusedKey = after[1] === 'c' ? 'b' : 'c';
      if (focusedKey === 'c') {
        fireEvent.click(screen.getByRole('button', { name: 'Next' }));
      }
      act(() => screen.getByRole('group', { name: new RegExp(`^card ${focusedKey}`) }).focus());
      rerender(example({ raw: true, defaultActiveIndex: 1, slides: keyed(after) }));
      expect(document.activeElement?.getAttribute('aria-label')).toMatch(name);
    });

    it('does not take focus when a page that lost focus earlier is removed', () => {
      const { rerender } = render(
        <>
          <button>Outside</button>
          {example({ raw: true, defaultActiveIndex: 2, slides: keyed(['a', 'b', 'c']) })}
        </>,
      );
      act(() => screen.getByRole('group', { name: /^card c/ }).focus());
      act(() => screen.getByRole('button', { name: 'Outside' }).focus());
      rerender(
        <>
          <button>Outside</button>
          {example({ raw: true, defaultActiveIndex: 2, slides: keyed(['a', 'b']) })}
        </>,
      );
      expect(screen.getByRole('button', { name: 'Outside' })).toHaveFocus();
    });

    it('settles a change whose page animation stops advancing, so autoplay continues', () => {
      jest.useFakeTimers();
      const animation = {
        ...runningAnimation(
          new Promise<void>(() => {
            // Never settles.
          }),
          () => undefined,
        ),
      };
      animatePages(() => [animation as unknown as Animation]);
      const onActiveIndexChange = jest.fn();
      render(
        example({ autoplay: true, autoplayInterval: 1000, onActiveIndexChange, slides: ['A', 'B', 'C'], perPage: 1 }),
      );
      fireEvent.click(screen.getByRole('button', { name: 'Play' }));
      act(() => jest.advanceTimersByTime(1000));
      expect(onActiveIndexChange).toHaveBeenCalledTimes(1);
      // Paused by script after it started: its `finished` never resolves.
      (animation as { playState: string }).playState = 'paused';
      expect(screen.getAllByRole('tabpanel')[0].parentElement).toHaveAttribute('aria-busy', 'true');
      act(() => jest.advanceTimersByTime(1100));
      expect(screen.getAllByRole('tabpanel')[0].parentElement).toHaveAttribute('aria-busy', 'false');
      act(() => jest.advanceTimersByTime(1000));
      expect(onActiveIndexChange).toHaveBeenCalledTimes(2);
    });

    it('numbers slides next to text and headings, and skips hidden cards', () => {
      render(
        <Carousel aria-label="Notes">
          <CarouselViewport>
            <CarouselPage>
              <h3>Morning</h3>
              <CarouselCard>A</CarouselCard>
              <CarouselCard hidden>Hidden</CarouselCard>
            </CarouselPage>
            <CarouselPage>
              Afternoon <CarouselCard>B</CarouselCard>
            </CarouselPage>
          </CarouselViewport>
          <CarouselNav />
        </Carousel>,
      );
      expect(screen.getByText('A')).toHaveAttribute('aria-label', '1 of 2');
      expect(screen.getByText('Hidden')).not.toHaveAttribute('aria-label');
      expect(screen.getByText('B')).toHaveAttribute('aria-label', '2 of 2');
    });

    it('numbers the slides of components marked with markCarouselPart', () => {
      const StyledCard = markCarouselPart(
        React.forwardRef<HTMLDivElement, { children?: React.ReactNode }>((props, ref) =>
          renderCarouselCard(useCarouselCard(props, ref)),
        ),
        'card',
      );
      render(
        <Carousel aria-label="Notes">
          <CarouselViewport>
            <CarouselPage>
              <StyledCard>A</StyledCard>
            </CarouselPage>
            <CarouselPage>
              <CarouselCard>B</CarouselCard>
            </CarouselPage>
          </CarouselViewport>
          <CarouselNav />
        </Carousel>,
      );
      expect(screen.getByText('A')).toHaveAttribute('aria-label', '1 of 2');
      expect(screen.getByText('B')).toHaveAttribute('aria-label', '2 of 2');
    });

    it('names an arrow by its visible text, and passes its own children to the button', () => {
      render(
        <Carousel aria-label="Notes" defaultActiveIndex={1}>
          <CarouselPrevious>
            <span aria-hidden="true">‹</span>
          </CarouselPrevious>
          <CarouselViewport>{paged(['A', 'B', 'C'])}</CarouselViewport>
          <CarouselNext button={{ children: 'Suivant' }} />
        </Carousel>,
      );
      expect(screen.getByRole('button', { name: 'Suivant' })).not.toHaveAttribute('aria-label');
      expect(screen.getByRole('button', { name: 'Previous' })).toHaveTextContent('‹');
    });
  });
});
