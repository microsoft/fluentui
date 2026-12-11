# @fluentui/react-headless-components-preview

**React Headless Components for [Fluent UI React](https://react.fluentui.dev/)**

> [!WARNING]
> This package is **in preview and not production-ready**. APIs may change without notice before final release. **Do not use in production.**
>
> This package exposes unstyled, headless Fluent UI v9 primitives for teams building custom design systems. For most teams, [`@fluentui/react-components`](https://www.npmjs.com/package/@fluentui/react-components) remains the recommended default.

## Installation

```sh
npm install @fluentui/react-headless-components-preview
# or
yarn add @fluentui/react-headless-components-preview
```

`react` is a peer dependency (`@types/react` is an optional peer).

## Quick start

Every component ships from its own kebab-case subpath. The package root (`.`) intentionally exports nothing (`{}`), so
always import from a subpath:

```tsx
import { Button } from '@fluentui/react-headless-components-preview/button';
import styles from './MyButton.module.css';

export const MyButton = () => <Button className={styles.button}>Save</Button>;
```

Components render no styles. Style state through the `data-*` attributes they emit, not through class names you toggle
yourself. Boolean state is an empty attribute when on and absent when off, so select `[data-disabled]`, not
`[data-disabled="true"]`:

```css
.button[data-disabled] {
  opacity: 0.5;
}

.button[data-icon-only] {
  padding: 0;
}
```

Besides the component subpaths, the package publishes:

- `./provider`: `Provider`, which supplies `dir` and `targetDocument` (for example, for iframes) to headless components.
- `./positioning`: `usePositioning` and its helpers, for building your own positioned overlays.
- `./utils`: `toDataAttributeValue`, which converts state values to the `data-*` attribute format.

The full list of subpaths is the `exports` map in [`package.json`](./package.json). Each subpath has an API report in
[`etc/`](https://github.com/microsoft/fluentui/tree/master/packages/react-components/react-headless-components-preview/library/etc).

## Browser requirements

Headless components build on web-platform features instead of JavaScript re-implementations:

- **Popover API**: overlays render in the top layer with the Popover API (modal dialogs use `<dialog>` `showModal()`).
  Add a Popover API polyfill for browsers without it; otherwise non-modal overlays can't use the top layer and a
  development warning is logged.
- **CSS anchor positioning**: no polyfill needed. When the browser doesn't support it, or an option can't be expressed in
  CSS, overlays are positioned in JavaScript by `@fluentui/react-positioning`.
- **`focusgroup`**: arrow-key navigation in `Menu`, `Toolbar`, `TabList`, `TagGroup`, `Toaster`, and other composite
  widgets uses the native HTML `focusgroup` attribute where the browser supports it. If you target browsers without
  native support, initialize
  [`@microsoft/focusgroup-polyfill`](https://github.com/microsoft/polyfills/tree/main/packages/focusgroup) (for example
  with `polyfillBodyAndObserve()`); the library does not apply it for you. The polyfill checks for native support and
  skips initialization when the browser already implements `focusgroup`.

## Documentation

- Storybook docs, including browser support, polyfills, and styling guides: <https://storybooks.fluentui.dev/headless/>
  (source in [`apps/public-docsite-v9-headless`](https://github.com/microsoft/fluentui/tree/master/apps/public-docsite-v9-headless)).
- Package specs, including the canonical `data-*` attribute contract: [`docs/`](https://github.com/microsoft/fluentui/tree/master/packages/react-components/react-headless-components-preview/library/docs), starting
  with [`docs/Spec.md`](https://github.com/microsoft/fluentui/blob/master/packages/react-components/react-headless-components-preview/library/docs/Spec.md).

## State selector contract

Headless components expose resolved interaction and structural state through `data-*` attributes. Consumers that wrap these components, including visual-system packages, must preserve the attributes on the slot where headless emits them.

Existing attributes retain their current names and value semantics. Visual axes such as appearance, size, and shape are intentionally not part of the headless contract.

## Shared utilities

The package is self-contained: the runtime helpers needed to build on top of headless components are
exposed from dedicated subpaths. Together, these subpaths expose selected non-deprecated APIs from
the underlying packages and headless-specific helpers. Some of these APIs share names with
`@fluentui/react-components` exports, but they are not guaranteed to match them, and some (for
example `getTriggerChild`, `elementContains`, `omit`, `DistributiveOmit`, and
`FluentTriggerComponent`) are not exported by `@fluentui/react-components` at all:

- `@fluentui/react-headless-components-preview/utils` — slot and JSX helpers, SSR and ID providers,
  trigger and DOM helpers, and common hooks from `@fluentui/react-utilities` (`slot`, `assertSlots`,
  `useId`, `useMergedRefs`, `getTriggerChild`, `elementContains`, `ForwardRefComponent`, ...).
- `@fluentui/react-headless-components-preview/aria` — live-region announcement APIs from
  `@fluentui/react-aria` (`AriaLiveAnnouncer`, `useTypingAnnounce`, ...), plus the announce context
  from `@fluentui/react-shared-contexts` (`AnnounceProvider`, `useAnnounce`).
- `@fluentui/react-headless-components-preview/positioning` — the headless `usePositioning`
  implementation (CSS anchor positioning with a JavaScript fallback) and its helpers, plus
  `PositioningConfigurationProvider` from `@fluentui/react-positioning` to override positioning
  options for every positioned component in a subtree.

```tsx
import { slot, assertSlots, useId } from '@fluentui/react-headless-components-preview/utils';
import { AriaLiveAnnouncer, useAnnounce } from '@fluentui/react-headless-components-preview/aria';
```

## Bundle-size fixtures

Each public subpath has a generated fixture in `bundle-size/`, declared in
`project.json#metadata.bundleSizeFixtures`. A component fixture measures the entire entry point,
including its child components, hooks, render functions, and runtime helpers. It is not the size of
importing only one component. The `aria`, `positioning`, `provider`, and `utils` entry points are
measured separately as well.

```sh
yarn nx sync
yarn nx sync:check
yarn nx run react-headless-components-preview:bundle-size
yarn nx run react-headless-components-preview:verify-bundle-isolation
```

Add an `entryPoint` fixture declaration when adding a public subpath, then run `yarn nx sync`.
Do not edit generated fixtures or rename existing fixture `name` values: those names identify
historical bundle-size baselines. Fixtures use named imports from the public package subpaths, not
source files or namespace imports.

Monosize writes measurements and bundled output to `dist/bundle-size/`, using the repository's
shared bundler configuration and peer-dependency exclusions. Compare individual entry points to
find expensive dependencies; do not sum their sizes, since they share code. `AllComponents.fixture.js`
continues to measure the combined library and enforce the forbidden-package rules in
`bundle-isolation.config.json`.

For readable bundles, add `--debug --artifacts-location=dist/bundle-size-debug` to the bundle-size
command. For a dependency treemap of the combined library, add `--analyze` to the isolation command.
