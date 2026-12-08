`Carousel` shows peer content one page at a time; each page holds one or more slides. Name the collection with `aria-label`, like
"Upcoming workshops", rather than "Carousel".

## Usage

Import from `@fluentui/react-headless-components-preview/carousel` and compose the parts in reading order:

```tsx
<Carousel aria-label="Upcoming workshops">
  <CarouselAutoplayButton />
  <CarouselPrevious button={{ children: <ChevronLeftRegular /> }} />
  <CarouselViewport>
    <CarouselPage className="page">
      <CarouselCard aria-label="1 of 3">Keyboard navigation</CarouselCard>
      <CarouselCard aria-label="2 of 3">Semantic HTML</CarouselCard>
    </CarouselPage>
    <CarouselPage className="page">
      <CarouselCard aria-label="3 of 3">Responsive layouts</CarouselCard>
    </CarouselPage>
  </CarouselViewport>
  <CarouselNext button={{ children: <ChevronRightRegular /> }} />
  <CarouselNav>{index => <CarouselNavButton index={index} />}</CarouselNav>
</Carousel>
```

- Each child of `CarouselViewport` (fragments flattened) is one page, and the nav shows one button per page. Render
  a `CarouselPage` for each, directly or from your own component, and put that page's slides inside it. The carousel
  gives each `CarouselPage` its `id`, `role`, labels, `tabIndex`, `hidden`, `inert`, `aria-hidden` and page state
  attributes, replacing any you pass; a child that doesn't render a `CarouselPage` still counts as a page but gets
  none of them.
- Name each `CarouselCard` with `aria-label` or `aria-labelledby`. With a `CarouselNav`, a page without a focusable
  card becomes a tab stop itself.
- `useCarouselContext()`'s `pageCount` is 0 in the server render and the first client render, until the viewport
  mounts.
- How many slides a page holds is up to you: lay them out with CSS on the page, for example a grid. Keep pages
  equally full except the last, and keep slide state outside slides that can move to another page.

- Render only the controls you need. The carousel pages when its controls can reach every group: `CarouselNav`,
  both arrows, or one arrow with `circular`. Otherwise every slide stays visible, which is also what the server
  renders.
- Controls count as available from their own `disabled` and `hidden` props. If you disable a whole region, for
  example with `<fieldset disabled>`, pass `disabled` to the carousel parts too.
- `CarouselAutoplayButton` is optional. Render it first so it's the first focus stop.

## Selection

- `activeIndex` / `defaultActiveIndex` are zero-based **page** indices. `onActiveIndexChange` reports the
  `index` and the `reason` (`previous`, `next`, `nav` or `autoplay`).
- `circular` wraps navigation in both directions.
- The nav is a tablist: Left/Right, Home and End move between pages. Set `dir="rtl"` on the carousel or an
  ancestor for right-to-left layouts.

## Previous and Next

The arrows are plain buttons named "Previous" and "Next". Localize them with `button={{ 'aria-label': 'Précédent' }}`,
and pass your own chevron as the button's children, mirrored in RTL. At the first or last group (unless `circular`)
the arrow is hidden.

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

While a group change runs at the first or last group, the arrow stays focusable with `aria-disabled="true"`. Keep
the tooltip closed then; the examples do this with a controlled `visible`.

## Autoplay

Rotation starts only when the user presses Play. It pauses on hover and while the carousel is off-screen or the
tab is hidden, and stops on manual navigation. `autoplayInterval` defaults to 4000ms. The carousel doesn't read
`prefers-reduced-motion`: to respect it, don't render `CarouselAutoplayButton` when the user prefers reduced
motion. The Autoplay example hides it with a `prefers-reduced-motion` media query.

## Animation

Animate page changes in CSS with keyframe `animation` on `[data-carousel-page]`. While a change runs, the viewport
has `data-direction` (`next` or `previous`), the new page `data-incoming` and the old page `data-outgoing`; keep
the outgoing page visible until its animation ends. The carousel waits for these animations before moving focus,
so remove them under `prefers-reduced-motion` to make changes instant. Without animations, pages switch
immediately. The carousel waits for animations you start with `element.animate()` but never cancels them; if a
change settles early (for example when focus is inside the old page), cancel your own animations when
`data-incoming` and `data-outgoing` are removed.

## Styling hooks

- `Carousel`: `data-paged`, `data-playing`, `data-circular`.
- `CarouselViewport`: `data-paged`, `data-buttons`, `data-nav`, `data-transitioning`,
  `data-direction`. Pages are `[data-carousel-page]` with `data-active`, `data-incoming` or `data-outgoing`.
- `CarouselPrevious` / `CarouselNext`: `[data-carousel-button="previous|next"]`; style its `hidden` state with
  `visibility: hidden` so the viewport doesn't shift.
- `CarouselNavButton`: `data-selected`.

## Localization

Use `playLabel` / `pauseLabel` on `CarouselAutoplayButton`, and `getPageLabel` on `Carousel`.

Unlike the styled `Carousel`, this preview has no dragging or automatic grouping.
