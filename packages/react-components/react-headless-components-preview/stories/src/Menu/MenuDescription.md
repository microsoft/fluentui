Headless `Menu` for the `react-headless-components-preview` package.

Composes the `useMenu*Base_unstable` hooks from `@fluentui/react-menu` (introduced in #36087) without
Tabster, Griffel, or motion. The popover surface is rendered in the browser top
layer using the native HTML `popover="auto"` attribute, so no React Portal is
required and light dismiss (Escape, click-outside, popover-stack peer dismissal)
is owned by the platform.

Arrow-key navigation comes from the native `focusgroup` attribute: `MenuList`
renders `focusgroup="menu block wrap"`, so Up and Down move between items and
wrap at the ends. Browsers with native `focusgroup` support handle this
directly; if your app targets browsers without native support, initialize the
[`@microsoft/focusgroup-polyfill`](https://www.npmjs.com/package/@microsoft/focusgroup-polyfill)
(this Storybook does). The polyfill skips initialization when native support is present.

Consumers bring their own styles; the hook surface exposes ARIA wiring,
controlled `open` state, positioning, character-search, and selection state.
