# @fluentui/react-headless-components-preview Spec

## Background

`@fluentui/react-headless-components-preview` is an **advanced, opt-in** package that exposes the headless layer of Fluent UI v9 components: pure component logic, accessibility patterns, and semantic slot structure — without any styling opinions.

It is intended for teams building custom design systems that significantly diverge from Fluent 2. For most teams, the default styled components in `@fluentui/react-components` remain the recommended path.

**What this package provides:**

- Unstyled primitive components (headless components)
- Component behavior, structure, and ARIA patterns
- Keyboard handling
- Semantic slot structure
- Building blocks for advanced composition: `use{Component}` and `render{Component}`
- Optional context-value hooks for compound components (for example, `useAccordionContextValues`)

**What this package does NOT provide:**

- Design props (`appearance`, `size`, `shape`, etc.)
- Style logic (Griffel, design tokens)
- Motion styles (animations, transitions). Surface lifecycles may wait for consumer-defined exit motion before unmounting.
- Default slot implementations (icons, components)

> **Important:** Base hooks provide ARIA attributes and semantic structure, but not visual accessibility (e.g., focus indicators, sufficient contrast). Consumers are responsible for implementing these in their custom styles.

## Prior Art

- [RFC: Component Base State Hooks](../../../../../docs/react-v9/contributing/rfcs/react-components/convergence/base-state-hooks.md)
- Fluent UI v9 `_unstable` hook convention used throughout `@fluentui/react-*` packages

## Sample Code

Building a fully custom button using base hooks:

```tsx
import * as React from 'react';
import { useButton, renderButton } from '@fluentui/react-headless-components-preview/button';
import type { ButtonProps, ButtonState } from '@fluentui/react-headless-components-preview/button';

type CustomButtonProps = ButtonProps & {
  variant?: 'primary' | 'secondary' | 'tertiary';
  tone?: 'neutral' | 'success' | 'warning' | 'danger';
};

export const CustomButton = React.forwardRef<HTMLButtonElement, CustomButtonProps>(
  ({ variant = 'primary', tone = 'neutral', ...props }, ref) => {
    const state = useButton(props, ref);

    state.root.className = ['custom-btn', `custom-btn--${variant}`, `custom-btn--${tone}`, state.root.className]
      .filter(Boolean)
      .join(' ');

    if (state.icon) {
      state.icon.className = ['custom-btn__icon', state.icon.className].filter(Boolean).join(' ');
    }

    return renderButton(state as ButtonState);
  },
);
```

## API

### Naming Conventions

| Artifact   | Pattern                  | Example        |
| ---------- | ------------------------ | -------------- |
| Primitive  | `${ComponentName}`       | `Button`       |
| Hook       | `use${ComponentName}`    | `useButton`    |
| Props type | `${ComponentName}Props`  | `ButtonProps`  |
| State type | `${ComponentName}State`  | `ButtonState`  |
| Render fn  | `render${ComponentName}` | `renderButton` |

Public exports in this package use stable names and wrap internal `_unstable` base hooks from individual component packages.

### Type Hierarchy

```tsx
// Package types are the headless/base component contracts
type ButtonProps = ComponentProps<ButtonSlots> & {
  disabled?: boolean;
  disabledFocusable?: boolean;
  iconPosition?: 'before' | 'after';
};

type ButtonState = ComponentState<ButtonSlots> & {
  disabled: boolean;
  disabledFocusable: boolean;
  iconPosition: 'before' | 'after';
  iconOnly: boolean;
};
```

### Exported Components

Each component family ships from its own kebab-case subpath (for example,
`@fluentui/react-headless-components-preview/button`) with its unstyled primitives and the low-level building blocks
for advanced composition: `use{Component}` hooks, `render{Component}` functions, and context hooks for compound
families. The package root (`.`) exports nothing (`{}`); always import from a subpath.

The source of truth for what ships is:

- the `exports` map in [`library/package.json`](../package.json), generated from `src/*.ts` by `yarn nx sync`, for the
  list of subpaths;
- the per-subpath API reports in [`library/etc/`](../etc) (for example, [`etc/button.api.md`](../etc/button.api.md)) for
  the exact exports and signatures.

Besides the component subpaths, `./positioning` exports `usePositioning` and its helpers, `./provider` exports
`Provider`, and `./utils` exports `toDataAttributeValue`.

Most primitives wrap the base state hook of the matching `@fluentui/react-*` package. A few are headless-native: their
behavior is implemented in this package on top of web-platform primitives rather than re-exported from a styled
package's base hook. These are `Dialog` (native `<dialog>`, see [dialog-spec.md](./dialog-spec.md)), `Calendar`,
`DatePicker`, `TimePicker`, and `Carousel` (see [Carousel preview scope](#carousel-preview-scope)).

## Structure

### Composition Layers

```text
use{Component}Base_unstable   (internal base state hook — logic + accessibility)
        ↓
use{Component}                (public stable hook in this package)
  ↓
render{Component}             (public render function in this package)
  ↓
{Component}                   (unstyled primitive component in this package)
```

This package exposes headless primitives and their building blocks. Styled components in `@fluentui/react-components` continue to compose on top of the same base logic.

### Public API

Every exported component exposes:

- an unstyled primitive component (`Button`)
- a stable hook (`useButton`)
- a render function (`renderButton`)
- optional context-value hooks for compound patterns (`useAccordionContextValues`)

### Internal

For most components, the base logic lives in its individual package (for example, `@fluentui/react-button`), and this package re-exports stable wrappers and primitives on top of that base logic. The headless-native primitives listed under [Exported Components](#exported-components) implement their logic in this package.

#### Carousel preview scope

The `carousel` subpath is a fixed-group preview, not an unstyled replacement for `@fluentui/react-carousel`.
It groups one to four slides by position, registers explicit controls, and requests group selection and
user-started playback. The styled Carousel uses Embla for scrolling, automatic grouping and optional dragging;
its events and timing are not this preview's contract. Changes to one do not imply parity in the other.

Maintain the preview behavior and regression tests in `library/src/components/Carousel`, and the visual
example in `stories/src/Carousel`, under the headless package's existing CODEOWNERS. A shared base or a
parity commitment would require a separate decision with the styled package's maintainers.

## `data-*` attribute contract

Headless components expose resolved interaction and structural state through `data-*` attributes. These attributes are
the supported styling contract: style state with `[data-*]` selectors (plus semantic ARIA and native selectors) instead
of tracking the same state yourself. This section is the canonical definition of the contract.

### Value format

Values are produced with `toDataAttributeValue` from `@fluentui/react-headless-components-preview/utils`:

| State value                        | Rendered attribute     | Selector                 |
| ---------------------------------- | ---------------------- | ------------------------ |
| `true` or `'true'`                 | `data-open=""`         | `[data-open]`            |
| `false`, `'false'`, or `undefined` | _(omitted)_            | `:not([data-open])`      |
| Other strings and numbers          | `data-checked="mixed"` | `[data-checked='mixed']` |

- **Boolean state** is presence-only. Select `[data-disabled]`, never `[data-disabled="true"]`.
- **Enumerated state** carries its value, for example `data-orientation="horizontal"` or `"vertical"`, and
  `data-icon-position="before"` or `"after"`.
- **Mixed state** is a value on an otherwise boolean attribute: an indeterminate checkbox has `data-checked="mixed"`,
  which `[data-checked]` also matches.

### Placement and precedence

The rules below are authoring conventions for component hooks. Where a shipped component deviates, its documented
behavior wins.

- Attributes are emitted on the root slot, unless the component documents another slot as the semantic owner of the
  state (for example, `PopoverSurface` and `DialogSurface` carry `data-open`).
- Hooks should apply reserved attributes after consumer props are resolved, so a consumer can't override them into a
  false representation of the state. Triggers that clone their child are an exception today: `PopoverTrigger` spreads
  the child's props after it computes `data-open`, so a `data-open` passed on the trigger child wins, even while the
  popover is closed. Don't set reserved attributes on a cloned trigger child.
- Attributes set on a slot are typed on the component's state (usually `{Component}State['root']`) and then
  appear in the generated API report in [`library/etc/`](../etc), but the reports aren't an exhaustive selector
  inventory: attributes written onto nested elements, such as `data-today` on `Calendar` day cells, don't appear
  there. Use a component's spec and Storybook stories alongside its API report to find its selectors. The positioning
  attributes described below are written to the DOM by `usePositioning` instead.

### Common attributes

| Attribute                      | Meaning                                                           |
| ------------------------------ | ----------------------------------------------------------------- |
| `data-disabled`                | Disabled. Can appear together with `data-disabled-focusable`.     |
| `data-disabled-focusable`      | Disabled but still in the tab order.                              |
| `data-open`                    | Open or expanded overlay, disclosure, or trigger.                 |
| `data-selected`                | Selected item.                                                    |
| `data-checked`                 | Checked or pressed; `mixed` when indeterminate.                   |
| `data-active`, `data-inactive` | Active or inactive (for example, `Avatar`).                       |
| `data-invalid`                 | Failed validation.                                                |
| `data-readonly`                | Read-only.                                                        |
| `data-orientation`             | `horizontal` or `vertical`.                                       |
| `data-icon-only`               | Button-like component that renders only an icon.                  |
| `data-icon-position`           | `before` or `after`.                                              |
| `data-placement`               | Resolved placement of a positioned overlay (see below).           |
| `data-modal-type`              | `modal`, `non-modal`, or `alert` on `DialogSurface` and `Drawer`. |

Components add their own attributes where needed, for example `data-placeholder` on `Dropdown`, `data-intent` on
`Toast`, and `data-toaster-position` on the `Toaster` position container. Each component's Storybook description lists
the attributes it emits.

Positioned overlays (see `usePositioning` in `@fluentui/react-headless-components-preview/positioning`) get
`data-placement` on the positioned element, reflecting the placement after any flip. When an arrow is rendered, it is a
`<div data-arrow="">` inside the surface.

### What is not part of the contract

- Design props such as `appearance`, `size`, and `shape` are not reflected as attributes. `RatingItem`'s
  `data-appearance` (`filled`, `filled-half`, or `outline`) is a documented exception: it describes the item's fill
  state, not a visual variant.
- Attributes written by upstream internals, such as `data-tabster` and the `data-popper-*` attributes from
  `@fluentui/react-positioning`, are implementation details.

### Compatibility

Existing attributes keep their names and value semantics. Removing or renaming an attribute, or changing its values, is a
breaking change. New attributes must be typed on the state, tested, and documented.

## Migration

This package is a new addition; there is no migration from v8 or v0. For teams currently using full Fluent UI components that want to adopt base hooks, the path is:

1. Replace `useButton_unstable(props, ref)` with `useButton(props, ref)` from this package
2. Remove design props (`appearance`, `size`, `shape`) from your props type and use `ButtonProps` from this package
3. Apply your own class names or styles to the returned state slots before passing to the render function

## Behaviors

Headless hooks encapsulate interactive behavior inherited by the styled component layer:

### Component States

- **Disabled**: ARIA `disabled` and `aria-disabled` attributes set; keyboard events suppressed where appropriate
- **DisabledFocusable**: Element remains focusable while being semantically disabled (`aria-disabled="true"`)
- **Expanded / collapsed**: Accordion primitives manage disclosure state and relationships via ARIA

### Interaction

#### Keyboard

Keyboard behavior is component-specific and follows WAI-ARIA authoring practices. Components built on shared base hooks share core state and behavior with their styled counterparts, but headless keyboard navigation relies on web-platform primitives (the `focusgroup` attribute, the native top layer) instead of Tabster wrappers, so it can differ from the styled component. For example, headless `TagGroup` renders `focusgroup="toolbar inline wrap"` for arrow-key navigation and doesn't restore focus after a tag is dismissed, which the styled `TagGroup` does through Tabster.

#### Cursor

No cursor styles are applied by base hooks. Consumers are responsible for setting appropriate cursor styles.

#### Touch

Touch events are handled via the same event handlers applied to root slots.

#### Screen readers

- ARIA roles, states, and properties are applied by the hooks

## Accessibility

Headless hooks and primitives provide the semantic foundation for accessibility, but consumers must ensure their custom styles maintain:

- **Visible focus indicators** — base hooks do not apply focus ring styles
- **Sufficient color contrast** — base hooks do not apply colors or tokens
- **Appropriate visual feedback** for all interactive states (hover, active, disabled)

### ARIA Patterns Applied

Each component follows the WAI-ARIA authoring practice of its styled v9 counterpart (for example, the Accordion
pattern for `Accordion`, the Button pattern for `Button`, and the Separator pattern for `Divider`). The per-component
specs in this folder document the patterns that differ, such as the native `<dialog>` semantics in
[dialog-spec.md](./dialog-spec.md) and [popover-spec.md](./popover-spec.md).

> Shared-base components reuse the base hooks of their individual packages for core state and behavior. Their keyboard navigation and focus management use web-platform primitives (`focusgroup`, the native top layer) instead of the Tabster wrappers of the styled packages, so behavior such as focus restoration after dismissal can differ (see [Keyboard](#keyboard)). For the separate fixed-group contract, see [Carousel preview scope](#carousel-preview-scope).
