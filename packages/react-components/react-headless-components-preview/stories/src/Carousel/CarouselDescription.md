`Carousel` shows peer content one page at a time; each page holds one or more slides. Name the collection with
`aria-label`, like "Upcoming workshops", rather than "Carousel".

## Usage

Import from `@fluentui/react-headless-components-preview/carousel` and compose the parts in reading order:

```tsx
<Carousel aria-label="Upcoming workshops">
  <CarouselAutoplayButton />
  <CarouselPrevious button={{ children: <ChevronLeftRegular /> }} />
  <CarouselViewport>
    <CarouselPage className="page">
      <CarouselCard aria-label="Keyboard navigation">…</CarouselCard>
      <CarouselCard aria-label="Semantic HTML">…</CarouselCard>
    </CarouselPage>
    <CarouselPage className="page">
      <CarouselCard aria-label="Responsive layouts">…</CarouselCard>
    </CarouselPage>
  </CarouselViewport>
  <CarouselNext button={{ children: <ChevronRightRegular /> }} />
  <CarouselNav>{() => <CarouselNavButton />}</CarouselNav>
</Carousel>
```

- Each child of `CarouselViewport` (fragments flattened) is one page, and the nav shows one button per page. Render
  a `CarouselPage` for each, directly or from your own component, and put that page's slides inside it. The carousel
  gives each `CarouselPage` its `id`, `role`, labels, `tabIndex`, `hidden`, `inert`, `aria-hidden` and page state
  attributes, replacing any you pass. A child that renders no `CarouselPage` gets none of them; one that renders
  several gets them on the first only. Either way the carousel warns in development. A `CarouselPage` nested inside a
  page is an ordinary element.
- Cards are numbered across all pages: a card's name is `getSlideLabel(position, total, ariaLabel)`, by default
  "2 of 5" or, with an `aria-label`, "2 of 5: Semantic HTML". Hidden and inert cards get no position. Numbering works
  on the server too, as long as each viewport child is a `CarouselPage` element whose children are `CarouselCard`
  elements, text, or plain elements without cards, like a heading (fragments flattened). Any other child might render
  slides of its own, so the carousel can't count them all: it numbers no card, and warns in development. Name the
  cards yourself then. If you build your own page or card component from `useCarouselPage` or `useCarouselCard`, mark
  it with `markCarouselPart(Component, 'page' | 'card')` so its slides are numbered too. `aria-labelledby` on a card
  always replaces the generated name.
- With a `CarouselNav`, a page without a focusable card becomes a tab stop itself.
- `useCarouselContext()`'s `pageCount` is 0 in the server render and the first client render, until the viewport
  mounts.
- How many slides a page holds is up to you: lay them out with CSS on the page, for example a grid. Keep pages
  equally full except the last, and keep slide state outside slides that can move to another page.
- Render only the controls you need. The carousel pages when its controls can reach every page: `CarouselNav`,
  both arrows, or one arrow with `circular`. Otherwise every slide stays visible, which is also what the server
  renders. Until the parts register, the root has `data-pending` and only the page that will be selected has
  `data-active`; hide the other pages then to avoid a layout shift on hydration:
  `[data-pending] [data-carousel-page]:not([data-active]) { display: none }`.
- `CarouselNav` calls its render function once per page and gives each `CarouselNavButton` its index, so pass `index`
  only when you render the button some other way. A tablist with a missing, repeated or out-of-range index doesn't
  page the carousel, and warns in development.
- Controls count as available from their own `disabled` and `hidden` props. If you disable a whole region, for
  example with `<fieldset disabled>`, pass `disabled` to the carousel parts too.
- `CarouselAutoplayButton` is optional. Render it first so it's the first focus stop.

## Selection

- `activeIndex` / `defaultActiveIndex` are zero-based **page** indices; fractions round down. A `defaultActiveIndex`
  beyond the rendered pages waits for its page, so pages that arrive later (after a placeholder) still open there.
  Selection follows the index, not the page: inserting a page before the selected one shows a different page. `onActiveIndexChange` reports the
  `index` and the `reason` (`previous`, `next`, `nav` or `autoplay`).
- `circular` wraps navigation in both directions.
- The nav is a tablist: Left/Right, Home and End move between pages. Set `dir="rtl"` on the carousel or an
  ancestor for right-to-left layouts.

## Previous and Next

The arrows are plain buttons named "Previous" and "Next" unless they have their own `aria-label`, `aria-labelledby`
or visible text. Localize them with `button={{ 'aria-label': 'Précédent' }}`, and pass your own chevron as the
button's children (the arrow's own children work too), mirrored in RTL. At the first or last page (unless
`circular`) the arrow is hidden.

To add a tooltip, wrap the button through the slot render function, render the chevron inside it, and show its name:

```tsx
const withTooltip: SlotRenderFunction<React.ComponentPropsWithRef<'button'>> = (Component, props) => (
  <Tooltip relationship="inaccessible" content={props['aria-label']}>
    <Component {...props}>
      <ChevronRightRegular />
    </Component>
  </Tooltip>
);

<CarouselNext button={{ children: withTooltip }} />;
```

While a page change runs at the first or last page, the arrow stays focusable with `aria-disabled="true"`. Keep
the tooltip closed then, for example with a controlled `visible`.

## Autoplay

Rotation starts only when the user presses Play. It pauses on hover and while the carousel is off-screen or the
tab is hidden, and stops on manual navigation. `autoplayInterval` defaults to 4000ms. While the user prefers reduced
motion, autoplay is unavailable: rotation stops, and `CarouselAutoplayButton` stays focusable with
`aria-disabled="true"`, `data-reduced-motion` and the visible `reducedMotionLabel`. Clearing the preference doesn't
restart rotation.

## Animation

Animate page changes in CSS with keyframe `animation` on `[data-carousel-page]`. While a change runs, the viewport
has `data-direction` (`next` or `previous`), the new page `data-incoming` and the old page `data-outgoing`; keep
the outgoing page visible until its animation ends. The carousel waits for these animations before moving focus,
so remove them under `prefers-reduced-motion` to make changes instant. Without animations, pages switch
immediately. An animation that is paused or stops advancing holds a change only until a second past its planned
end. The carousel waits for animations you start with `element.animate()` but never cancels them; if a
change settles early (for example when focus is inside the old page), cancel your own animations when
`data-incoming` and `data-outgoing` are removed.

## Styling hooks

- `Carousel`: `data-pending`, `data-paged`, `data-playing`, `data-circular`.
- `CarouselViewport`: `data-paged`, `data-buttons`, `data-nav`, `data-transitioning`,
  `data-direction`. Pages are `[data-carousel-page]` with `data-active`, `data-incoming` or `data-outgoing`.
- `CarouselPrevious` / `CarouselNext`: `[data-carousel-button="previous|next"]`; style its `hidden` state with
  `visibility: hidden` so the viewport doesn't shift.
- `CarouselNavButton`: `data-selected`.
- `CarouselAutoplayButton`: `data-reduced-motion`.

## Localization

Use `playLabel`, `pauseLabel` and `reducedMotionLabel` on `CarouselAutoplayButton`, and `getPageLabel` and
`getSlideLabel` on `Carousel`.

Unlike the styled `Carousel`, this preview has no dragging or automatic grouping.
