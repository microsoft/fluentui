# @fluentui/react-headless-components-preview

**React Headless Components for [Fluent UI React](https://react.fluentui.dev/)**

> [!WARNING] > **This package is in preview and not production-ready.** APIs may change without notice before final release. **Do not use in production.**
>
> This package exposes unstyled, headless Fluent UI v9 primitives for teams building custom design systems. For most teams, [`@fluentui/react-components`](https://www.npmjs.com/package/@fluentui/react-components) remains the recommended default.

## Keyboard navigation and the `focusgroup` polyfill

Several components (for example Toolbar, TabList, TagGroup, TagPicker, SwatchPicker, and Tree) emit the
[`focusgroup`](https://open-ui.org/components/scoped-focusgroup.explainer/) attribute for arrow-key navigation
instead of managing roving `tabindex` themselves. Browsers without native `focusgroup` support need
[`@microsoft/focusgroup-polyfill`](https://www.npmjs.com/package/@microsoft/focusgroup-polyfill), which this
package declares as an optional peer dependency. It is not imported by this package; install it and start it
once at your application root:

```ts
import { polyfillBodyAndObserve } from '@microsoft/focusgroup-polyfill/shadowless';

polyfillBodyAndObserve();
```

Use the default `@microsoft/focusgroup-polyfill` entry point instead of `/shadowless` when focusgroup items
live inside Shadow DOM. Without native support or the polyfill, arrow-key navigation in these components
does not work.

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
