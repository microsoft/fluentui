# Popover — Headless Spec

> The source of truth for the full public API (every export, prop, and signature) is
> [`library/etc/popover.api.md`](../etc/popover.api.md), and [`library/etc/positioning.api.md`](../etc/positioning.api.md)
> for `usePositioning`. This document describes the behavior behind them.

## Overview

Popover is an anchored overlay surface that displays transient content (actions, details, confirmations, rich tooltips) next to a trigger element. It composes a trigger (optional if opened programmatically), a surface (the floating content), and an optional arrow. The surface elevates into the browser's **top layer** via the native HTML Popover API (or `<dialog>` `showModal()` in modal mode). Placement uses native **CSS anchor positioning** when the browser supports it and the options can be expressed in CSS, and falls back to the JavaScript engine of `@fluentui/react-positioning` otherwise. See [Positioning](#positioning).

Popover lets the browser manage dismissal: a non-modal surface is rendered with `popover="auto"`, so Escape, click-outside, and popover-stack peer-dismissal happen at HTML Popover spec timing and are mirrored back into React via the surface's `toggle` event. Open paths (click, hover, context-menu, controlled `open`) flow through React; close paths defer to the browser. When `inertTrapFocus` is enabled, the default `<dialog>` surface instead opens modally with `showModal()` and `role="dialog"`; see [Focus management](#focus-management).

## Composition

```
Popover
├── PopoverTrigger (optional — clones a single child, wires events)
└── PopoverSurface
    ├── [arrow] (optional — rendered when withArrow={true})
    └── children / content
```

Popover is a compound component. `PopoverTrigger` is optional — a surface with no trigger is opened only through `defaultOpen` or a controlled `open` prop. `positioning.target` and `positioningRef.setTarget` choose what the surface is anchored to; they don't open it. See [Without a trigger](#without-a-trigger).

`PopoverTrigger` takes **exactly one child** and clones it to attach click/keydown/hover/context-menu handlers plus a merged ref.

## Props API

### `Popover`

| Prop              | Type                             | Default     | Description                                                                                                                                                                                                            |
| ----------------- | -------------------------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `open`            | `boolean`                        | `undefined` | Controlled: whether the surface is visible. Omit for uncontrolled.                                                                                                                                                     |
| `defaultOpen`     | `boolean`                        | `false`     | Uncontrolled: initial visibility.                                                                                                                                                                                      |
| `onOpenChange`    | `EventHandler<OnOpenChangeData>` | —           | Called with `(event, { event, type, open })` when a user interaction requests an open or close, or the browser opens or closes the surface. Not called when the controlled `open` prop changes. See [Events](#events). |
| `openOnHover`     | `boolean`                        | `false`     | Open on `mouseenter` of the trigger; close on `mouseleave` (with delay).                                                                                                                                               |
| `mouseLeaveDelay` | `number` (ms)                    | `500`       | Delay before closing when hover leaves, giving the user time to move into the surface.                                                                                                                                 |
| `openOnContext`   | `boolean`                        | `false`     | Open on the trigger's context-menu event (right-click / Shift+F10). Click and keyboard activation are ignored while on.                                                                                                |
| `withArrow`       | `boolean`                        | `false`     | Render an arrow element inside the surface. Consumer CSS positions/rotates it using `[data-placement]`.                                                                                                                |
| `positioning`     | `PositioningShorthand`           | `undefined` | Shorthand (`'below-start'`) or object (`{ position, align, offset, ... }`). See [Positioning](#positioning).                                                                                                           |
| `inertTrapFocus`  | `boolean`                        | `false`     | Open the popover as a modal via `HTMLDialogElement.showModal()`. See [Focus management](#focus-management).                                                                                                            |
| `id`              | `string`                         | generated   | Id of the surface, referenced by the trigger's `aria-details` and `aria-controls`. Set it here, not on `PopoverSurface`.                                                                                               |

### `PopoverTrigger`

| Prop                       | Type           | Default | Description                                                                                        |
| -------------------------- | -------------- | ------- | -------------------------------------------------------------------------------------------------- |
| `children`                 | `ReactElement` | —       | Exactly one child element. Cloned with merged handlers and ref.                                    |
| `disableButtonEnhancement` | `boolean`      | `false` | Skip `useARIAButtonProps` enhancement. Use when the child is already a fully-featured ARIA button. |

### `PopoverSurface`

| Prop       | Type                | Default    | Description                                                                                                                                      |
| ---------- | ------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `as`       | `'dialog' \| 'div'` | `'dialog'` | Root element. Use `as="div"` only for non-modal surfaces; focus trapping requires the default `<dialog>` and warns in development when combined. |
| `tabIndex` | `number`            | —          | Forwarded to the rendered root so the surface can be focusable when the consumer needs it (e.g. `tabIndex={-1}`).                                |
| `children` | `ReactNode`         | —          | Surface content.                                                                                                                                 |

`PopoverSurface` always uses the popover's surface id, so an `id` passed to `PopoverSurface` is overridden. Set `id` on `Popover` instead.

## States

| State              | Trigger                                                                                                                                    | Behaviour                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | ARIA                                                                                                                                                                                                                              |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Closed**         | Initial, or after dismissal                                                                                                                | Surface unmounted after its exit animations. Trigger has `aria-expanded="false"`, no `data-open`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `aria-expanded="false"` on trigger.                                                                                                                                                                                               |
| **Open**           | `open={true}` / click / keyboard activation / hover / right-click (depending on props)                                                     | Surface mounted and promoted into the top layer. `usePopover` calls `showModal()` when `inertTrapFocus={true}` (modal trap), otherwise `showPopover()` (non-modal). Both methods are feature-detected. `data-placement` starts as the requested placement and is updated with the resolved placement after flips.                                                                                                                                                                                                                                                                                                             | `aria-expanded="true"`, `aria-details` and `aria-controls` pointing at the surface, and `data-open=""` on trigger; `data-open=""` on surface. Surface role is explicitly `group` (default) or `dialog` (`inertTrapFocus={true}`). |
| **Hover-held**     | `openOnHover` and pointer inside trigger or surface                                                                                        | Popover stays open while pointer is inside either element; closes `mouseLeaveDelay` ms after it leaves both.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Same as Open.                                                                                                                                                                                                                     |
| **Context-pinned** | `openOnContext` + right-click                                                                                                              | `onOpenChange(e, { type: 'contextmenu', open: true })` with the mouse event. The surface is anchored to the trigger, not the cursor. Click and keyboard activation on the trigger do nothing.                                                                                                                                                                                                                                                                                                                                                                                                                                 | Same as Open.                                                                                                                                                                                                                     |
| **Dismissing**     | Browser-driven: Escape, click-outside, popover-stack peer dismissal. Plus React-driven hover-leave (`openOnHover`) and programmatic close. | `toggle` event on the surface mirrors the browser's decision into React; `onOpenChange(e, { open: false, type })` fires with the originating event.                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `aria-expanded` returns to `"false"` on trigger.                                                                                                                                                                                  |
| **Nested**         | Popover rendered inside another Popover's surface                                                                                          | Nested popovers participate in the browser-managed `popover="auto"` stack. Escape, click-outside, and peer-dismissal use native HTML Popover semantics, and each surface mirrors its own `toggle` event back into React — no React-side Escape filtering. Escape closes the topmost separately user-activated layer one at a time; nested layers opened programmatically without a separate user activation can share a browser close watcher and close together (see `top-layer-spec.md`). A nested `inertTrapFocus` popover stacks via `showModal()` and suspends the outer trap until it closes (browser top-layer rules). | Each surface keeps its own role per its `inertTrapFocus` setting.                                                                                                                                                                 |

## Keyboard Navigation

### On trigger

| Key                              | Action                                                                                                                                   |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **Enter / Space**                | Toggle open state. (Provided by `useARIAButtonProps` when the child is not already a button/link; disabled when `openOnContext={true}`.) |
| **Escape**                       | If the surface is open, close it (`onOpenChange` with `type: 'keydown'`). Inside the surface, the browser handles Escape — see below.    |
| **Context-menu key / Shift+F10** | Fires the native `contextmenu` event. When `openOnContext={true}`, opens the popover.                                                    |

### Inside surface

| Key               | Action                                                                                                                                                                                                                                                                                                                                                                                                      |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Tab**           | Default browser tab order; Tab may move focus out of the surface. With `inertTrapFocus={true}`, the platform's modal `<dialog>` semantics keep Tab inside the surface.                                                                                                                                                                                                                                      |
| **Shift + Tab**   | Default browser reverse tab order.                                                                                                                                                                                                                                                                                                                                                                          |
| **Escape**        | The browser closes the topmost popover (light dismiss), or the modal `<dialog>` with `inertTrapFocus`. Each Escape closes one separately user-activated layer, so a nested popover opened by its own user activation closes without its ancestors. Nested layers opened programmatically without a separate user activation can share a browser close watcher and close together (see `top-layer-spec.md`). |
| **Enter / Space** | Default button activation inside the surface.                                                                                                                                                                                                                                                                                                                                                               |

## Events

| Event          | Signature                                                                    | When it fires                                                                                                                                                                     |
| -------------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `onOpenChange` | `(e: SyntheticEvent \| Event, data: { event; type; open: boolean }) => void` | Trigger click or keyboard activation, hover, context menu, Escape on the trigger, or a change the browser made (usually a close from Escape inside the surface or click-outside). |

`onOpenChange` runs at two different moments:

- **React interactions are requests.** For a trigger click or keyboard activation, hover, context menu, or Escape on the trigger, `onOpenChange` runs when Popover requests the state update (in the event handler, or once `mouseLeaveDelay` elapses for `'mouseleave'`). Popover doesn't guarantee whether React renders that update before or after the callback runs. A controlled `open` stays unchanged until the handler updates it. Don't assume the surface's DOM state from the request: an open request can arrive while the surface is still mounted (for example, during its exit), or while it is already open (for example, `openOnHover` entering the open surface reports `open: true` again).
- **Browser toggles are notifications.** For a native `toggle` or a modal `close`, the browser has already changed the surface's shown state before `onOpenChange` runs. A `toggle` is usually a light dismiss, but it can also report an open, for example when a native invoker reopens the surface during its exit.

Always read `data.open` for the direction of the change; don't infer it from `data.type` or from whether the surface is mounted. Code that needs the committed DOM (for example, measuring or focusing an element inside the surface) belongs in an effect keyed on `open`, not in `onOpenChange`.

There is no separate `onDismiss`, and `onOpenChange` can't veto a change. `data.type` is the `type` of the originating event, so it identifies the source: `'click'`, `'keydown'` (Escape on the trigger), `'mouseenter'`, `'mouseleave'` (reported after `mouseLeaveDelay`), `'contextmenu'`, `'toggle'` (a native popover toggle, usually a light dismiss of a non-modal surface), or `'close'` (a modal surface closed by the browser, for example on Escape).

## Accessibility

### ARIA pattern

```tsx
// Trigger
<button
  aria-expanded={open ? 'true' : 'false'}
  aria-haspopup={inertTrapFocus ? 'dialog' : undefined}
  aria-details={open ? surfaceId : undefined}
  aria-controls={open ? surfaceId : undefined}
  data-open={open ? '' : undefined}
  // click / keydown / context / hover handlers merged onto the cloned child
/>

// Surface (top layer) — <dialog> by default; may be <div> when inertTrapFocus is false
<SurfaceElement
  id={surfaceId}
  popover={inertTrapFocus ? undefined : 'auto'}
  role={inertTrapFocus ? 'dialog' : 'group'}
  data-popover-surface=""
  data-placement="below-start"   // written by usePositioning; updated with the resolved placement
  data-open=""
/>
```

### Trigger ↔ surface ARIA wiring

The HTML Popover spec sets up an **implicit `aria-details` / `aria-expanded` relationship** between an invoker (a button with the `popovertarget` attribute) and its popover. Headless Popover does **not** use `popovertarget` because:

- `popovertarget` is ignored on non-button elements (`<a>`, custom `<div>` triggers, etc.) per the HTML spec, so it cannot serve as the universal wiring path.
- Hover-to-open, context-menu-open, programmatic open, and trigger-less open all require an imperative `showPopover()` call, so the browser's invoker-driven open path is unused for those flows anyway.
- Maintaining two parallel open paths (browser-driven via `popovertarget`, React-driven via `showPopover()`) within a single component would force per-trigger branching and produce inconsistent ARIA across instances.

Instead, the relationship is wired **explicitly** and uniformly:

- `usePopover` uses `Popover`'s `id` prop, or generates a stable id via `useId('fui-popover-surface-')`, and stores it on context as `surfaceId`.
- `usePopoverSurface` writes `id={surfaceId}` on the surface root **after** spreading `props`, so the trigger always references the rendered surface. An `id` passed to `PopoverSurface` is overridden; set `id` on `Popover` to choose it.
- `usePopoverTrigger` writes `aria-details={surfaceId}` and `aria-controls={surfaceId}` on the cloned trigger **only while `open` is true**, since the surface only mounts while open (`renderPopover.tsx`). When closed, both are omitted to avoid pointing at a non-existent element.
- `aria-expanded` reflects `open` on every render. `aria-haspopup="dialog"` is set when `inertTrapFocus` is enabled; otherwise it is omitted because the default non-modal surface has `role="group"`. Consumer-supplied trigger attributes take precedence.

This matches the behavioural guarantees consumers would get from `popovertarget` (for the ARIA-relationship piece).

### Surface element

`PopoverSurface` renders as a native **`<dialog>`** by default. Consumers can set `as="div"` for a non-modal surface. Both supported non-modal roots receive `popover="auto"` and open with `showPopover()`.

When `inertTrapFocus={true}`, the surface must remain a `<dialog>` and opens with `showModal()`. Combining `as="div"` with `inertTrapFocus` is unsupported and produces a development warning because a `<div>` does not implement the modal dialog API.

The default element follows the [Open UI popover-vs-dialog research](https://open-ui.org/components/popover.research.explainer/#popover-vs-dialog), which recommends `<dialog popover>` for top-layer non-modal cases — it preserves popover-style stacking and light-dismiss in the default path while leaving modal trap as a one-method swap when consumers opt in.

### Role selection

The role on the surface depends on `inertTrapFocus`:

| `inertTrapFocus` | Implicit/explicit role                                                                                                                   | Why                                                                                                                             |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `false`          | Explicit `role="group"`, overriding `<dialog>`'s implicit `role="dialog"` when the default root is used.                                 | Non-modal anchored container suitable for menus, cards, and informational overlays. Matches the prior contract.                 |
| `true`           | Explicit `role="dialog"` by default (or another valid role if a consumer overrides it via props); `showModal()` supplies modal behavior. | Modal dialog semantics for assistive tech; the surface must use the default `<dialog>` root so the browser can open it modally. |

### Focus management

The surface's show/hide and exit come from the shared top-layer hooks (`useDialogLayerOpenState` with `returnFocus`, `useLayerPresence`); there is no React-side focus trap or focus finder.

- **`inertTrapFocus={false}` (default).** The surface opens with `showPopover()`. With the default `<dialog>` root, the browser runs the `<dialog>` focusing steps: focus moves to a child with the HTML `autofocus` attribute, otherwise to the first focusable child, or to the surface itself when it has none. With `as="div"`, focus moves only to a child with the HTML `autofocus` attribute and otherwise stays where it was (useful for hover disclosures). No focus trap — Tab follows the document's normal tab order. Light dismiss is browser-managed.
- **`inertTrapFocus={true}`.** The browser opens the surface via `dialog.showModal()` and runs the modal `<dialog>` focusing steps: focus moves to the first sequentially-focusable descendant (or to a child carrying `autofocus`), the rest of the page is **inert**, and Tab cycles inside the surface. Because the trap comes from inertness, not from intercepting Tab, Tab from the last focusable element may move focus to the browser UI (address bar, toolbar) before wrapping back into the surface.
- **Restore.** The browser restores focus on close. When focus was inside the surface as it started closing and is now lost to `<body>` or still inside it, focus moves to the trigger. Focus the user moved elsewhere is left alone.

#### Why `inertTrapFocus` and not `trapFocus`

The prop used to be called `trapFocus`. It was renamed because the behavior above is what v9 calls `inertTrapFocus`, and the old name suggested the v9 `trapFocus` behavior, which is different:

| v9 Popover                      | v9 behavior                                                                                         | Headless Popover                    |
| ------------------------------- | --------------------------------------------------------------------------------------------------- | ----------------------------------- |
| `trapFocus`                     | Tabster trap: Tab wraps inside the surface and never reaches the browser UI. The page is not inert. | Not supported.                      |
| `trapFocus` + `inertTrapFocus`  | HTML dialog spec trap: the page is inert, Tab can reach the browser UI.                             | `inertTrapFocus`                    |
| `trapFocus` + `legacyTrapFocus` | Deprecated alias of the tabster trap.                                                               | Not supported.                      |
| _(none)_                        | Non-modal.                                                                                          | Default (`inertTrapFocus={false}`). |

Popover uses `inertTrapFocus` to choose a modal `<dialog>` opened with `showModal()`. The headless Dialog chooses modality with `modalType` instead and accepts `inertTrapFocus` for API parity only: setting `inertTrapFocus` on a non-modal `Dialog` doesn't make it modal.

**Breaking change:** `trapFocus` was removed without an alias. Replace `trapFocus` with `inertTrapFocus`; the behavior is unchanged. A leftover `trapFocus` prop is ignored and the popover opens non-modally.

#### Specifying initial focus

Consumers choose the child that receives initial focus with the HTML `autofocus` attribute, which the browser's focusing steps honor in both show modes. Set the attribute itself, for example with a ref callback: `<input ref={el => el?.setAttribute('autofocus', '')} />`. React's camel-case `autoFocus` prop is not a substitute: React doesn't render it as the attribute, and instead calls `focus()` when the element mounts, before the surface is shown in the top layer, so the browser's open steps don't see it. There is no `initialFocusRef` prop. To focus something only after a non-modal surface opens, focus it in an effect that runs when `open` becomes `true`.

#### Cancel handling (modal Esc)

When `inertTrapFocus={true}`, Escape fires the native `cancel` event and the browser closes the dialog, restoring focus to the trigger. The surface reports the native `close` event, so `onOpenChange` fires with `type: 'close'` and `open: false`. `onOpenChange` can't veto it; to keep the surface open, call `event.preventDefault()` in an `onCancel` handler on `PopoverSurface`. Dialog differs on purpose: `DialogSurface` prevents `cancel` itself so `onOpenChange` can veto the close.

### Labeling

- Labels on a `role="group"` surface are optional but recommended when the surface's purpose isn't obvious from nearby context — e.g., `aria-label` or `aria-labelledby` pointing to a heading inside the surface.
- The trigger's accessible name remains the child element's own name (the component does nothing that would clobber it).

### Live regions

The headless Popover does **not** add `aria-live` to the surface. Consumers rendering dynamic content (loading states, async messages) inside the surface should wrap the dynamic region in their own live region.

## Positioning

Placement is handled by the hybrid `usePositioning` hook (exported from the `./positioning` subpath). It positions the surface with native CSS anchor positioning when the browser supports it (`CSS.supports('(anchor-name: --a) and (position-area: top)')`) and every option can be expressed in CSS. Otherwise it falls back to the JavaScript engine of `@fluentui/react-positioning` (`createPositionManager`). The JavaScript engine is used for:

- browsers without CSS anchor positioning
- an arrow element registered through `usePositioning`'s returned `arrowRef`, so the engine can point it at the center of the target (`Popover`'s `withArrow` doesn't register one; see [Arrow](#arrow))
- `autoSize`, `shiftToCoverTarget`, `unstable_disableTether`, `flipBoundary`, `overflowBoundary`, `overflowBoundaryPadding`, a function `offset`, or a nonzero `flipBoundaryPadding`
- a virtual element target, or a target in a different tree (e.g. shadow root) than the surface

A `PositioningConfigurationProvider` configuration is applied to the options before the engine is chosen. Both engines dispatch `fui-positioningend` on the surface (delivered through `onPositioningEnd`), and both restore the styles and attributes they wrote when they stop positioning.

### Options (all optional)

| Option              | Type                                                | Default    | Effect                                                                                                                                                                                                                  |
| ------------------- | --------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `position`          | `'above' \| 'below' \| 'before' \| 'after'`         | `'above'`  | Which side of the anchor the surface sits on. Physical sides (`top`, `left`, …) are not accepted.                                                                                                                       |
| `align`             | `'start' \| 'center' \| 'end' \| 'top' \| 'bottom'` | `'center'` | Cross-axis alignment. `start` / `end` align `above` / `below`; `top` / `bottom` align `before` / `after` (e.g. `'before-top'`).                                                                                         |
| `offset`            | `number \| OffsetObject \| OffsetFunction`          | `0`        | Logical-margin offset from the anchor. A number is the main-axis offset. `OffsetObject` is `{ mainAxis: number; crossAxis?: number }`, e.g. `{ mainAxis: 0, crossAxis: 8 }`. The function form positions in JavaScript. |
| `fallbackPositions` | `PositioningShorthandValue[]`                       | `[]`       | Custom fallback chain. Each entry is converted to a `<position-area>` value inline in `position-try-fallbacks`.                                                                                                         |
| `coverTarget`       | `boolean`                                           | `false`    | Overlap the anchor instead of sitting beside it.                                                                                                                                                                        |
| `pinned`            | `boolean`                                           | `false`    | Disable fallback flipping; surface stays at the requested placement even if it overflows.                                                                                                                               |
| `matchTargetSize`   | `'width'`                                           | —          | Sets the surface's `width` to `anchor-size(width)`.                                                                                                                                                                     |
| `strategy`          | `'fixed' \| 'absolute'`                             | `'fixed'`  | CSS `position` property value on the surface. Unlike v9 (`'absolute'`), the default is `'fixed'`, which suits top-layer surfaces.                                                                                       |
| `target`            | `HTMLElement \| PositioningVirtualElement \| null`  | —          | Custom anchor element (not a ref). When set, `anchor-name` is written on this element instead of the trigger. Doesn't open it.                                                                                          |
| `positioningRef`    | `Ref<PositioningImperativeRef>`                     | —          | `{ setTarget(el): void; updatePosition(): void }`. `updatePosition` re-runs the active engine (or re-measures the CSS placement).                                                                                       |

### Rendering

On the CSS path:

- The hook appends a unique `--popover-anchor-<token>-<n>` name to the anchor's (trigger or custom target) `anchor-name` list in a layout effect, so several surfaces can share one anchor (e.g. a Tooltip and a Popover on the same button). On cleanup it removes only its own name.
- On the surface it writes `position: fixed` (or `absolute` with `strategy: 'absolute'`); `inset: auto` (as physical longhands); `margin: 0`; `position-anchor`; `position-area: <value>`; and `position-try-fallbacks` (`flip-block, flip-inline, flip-block flip-inline` by default, the converted `fallbackPositions`, or none when `pinned` or `coverTarget`). The `inset: auto; margin: 0` reset is required because the UA `[popover]` and `<dialog>` styles set `inset: 0; margin: auto`, which fights `position-area`.
- For center alignment, the hook also writes `place-self: anchor-center` as a workaround for https://crbug.com/438334710 (Chromium <=130 doesn't reliably apply the implicit anchor-center self-alignment to single-keyword `position-area` values).
- `createPlacementMeasure` measures where the browser placed the surface. The position manager of `@fluentui/react-positioning` uses it, instead of computing a position, to update on scroll and resize and when `updatePosition()` is called.

On both paths, `data-placement` is set to the requested placement and then updated with the resolved placement after flips. The position manager also writes the `@fluentui/react-positioning` visibility attributes (`data-popper-*`, not part of the [`data-*` contract](./Spec.md)).

### Arrow

With `withArrow`, `PopoverSurface` renders a `<div data-arrow="">` as its first child. `Popover` doesn't register that element with `usePositioning`, so the arrow alone doesn't switch to the JavaScript engine and nothing writes an offset on it: its placement along the surface edge, shape, and rotation are **consumer-owned CSS** keyed off the surface's `[data-placement]` (e.g. `[data-placement^='above'] > [data-arrow]`), as in the `WithArrow` story. The low-level `usePositioning` hook does support a JavaScript-positioned arrow: pass an element to its returned `arrowRef` and the engine offsets it toward the center of the target.

## Open / dismiss model

By default the surface is rendered with `popover="auto"`, so the **browser owns light dismiss**. With `inertTrapFocus={true}` it instead has no `popover` attribute and opens as a modal `<dialog>` via `showModal()`: the page is inert, there's no light dismiss on outside click, and Escape closes it (see [Cancel handling](#cancel-handling-modal-esc)). In both modes React drives opens from the built-in trigger interactions and the `open` prop, while opens and closes the browser makes itself (such as a native invoker reopening a still-mounted surface during its exit, or light dismiss) are reported back to React via `onOpenChange`.

### Open paths (React-driven)

| Source                   | Mechanism                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Click trigger            | `PopoverTrigger`'s cloned `onClick` calls `toggleOpen` → `setOpen(true)`.                                                                                                                                                                                                                                                                                                                         |
| Keyboard (Enter / Space) | `useARIAButtonProps` synthesizes a click for non-`<button>` triggers; native buttons activate normally.                                                                                                                                                                                                                                                                                           |
| Hover                    | `openOnHover={true}` → `mouseenter` on trigger or surface calls `setOpen(true)`. Closing waits `mouseLeaveDelay` ms.                                                                                                                                                                                                                                                                              |
| Context menu             | `openOnContext={true}` → for a right-click (`e.button === 2`), `contextmenu` on the trigger defers to the trailing `pointerup` (see [Context-menu open deferral](#context-menu-open-deferral)), then calls `setOpen(true)`. A keyboard context menu (Shift+F10 / ContextMenu key) calls `setOpen(true)` synchronously from `contextmenu`. The surface is anchored to the trigger, not the cursor. |
| Programmatic             | Consumer sets `open={true}` or uses `defaultOpen`. (`positioning.target` / `positioningRef.setTarget` only retarget the surface.)                                                                                                                                                                                                                                                                 |

When `open` flips to `true`, `usePopover` (through `useDialogLayerOpenState`) calls `surface.showModal()` if `inertTrapFocus` is set (modal `<dialog>` semantics: focus trap, autofocus, inert page, focus restoration on close), or `surface.showPopover()` otherwise (non-modal popover with browser-managed light dismiss). When `open` flips to `false`, it calls `dialog.close()` or `hidePopover()` while the element is still connected, so the browser runs its native focus restoration, and `useLayerPresence` unmounts the surface after its exit animations.

#### Context-menu open deferral

For a right-click, `openOnContext` cannot call `setOpen(true)` synchronously from the `contextmenu` handler. The right-click sequence (`pointerdown` → `contextmenu` → `pointerup` → `auxclick`, plus on some platforms a synthetic `click`) is not finished when `contextmenu` fires. Because the surface is rendered with `popover="auto"` and is opened **imperatively** via `showPopover()` — i.e. without an invoker association (no `popovertarget` attribute on the trigger) — trailing pointer/click events that arrive after opening can be treated by the browser's light-dismiss algorithm as outside-clicks. The browser then fires `toggle({ newState: 'closed' })` and the surface snaps shut immediately after opening.

To avoid this, `PopoverTrigger`'s `onContextMenu` handler:

1. Calls `e.preventDefault()` to suppress the native menu.
2. If the event wasn't a right-click (`e.button !== 2`, as for Shift+F10 or the ContextMenu key), calls `setOpen(nativeEvent, true)` synchronously and stops: a keyboard context menu has no trailing `pointerup`.
3. Otherwise, registers a one-shot capture-phase `pointerup` listener on `targetDocument`.
4. When that `pointerup` listener fires, it calls `setOpen(nativeEvent, true)` synchronously so the open is committed after the `contextmenu` event itself, rather than during it.

For right-clicks only, this implementation defers opening until `pointerup`, which avoids opening during the `contextmenu` event. A future iteration that adopts `popovertarget` invoker association on the trigger could let us simplify this path further, since the browser would then recognize the trigger's events as belonging to the popover.

### Dismiss paths (browser-driven, then mirrored)

| Source                                  | Mechanism                                                                                                                                                                               |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Escape                                  | Browser dismisses the topmost open popover per the HTML Popover light-dismiss algorithm. Layers opened without a separate user activation can share a close watcher and close together. |
| Click outside                           | Browser dismisses any popover whose ancestor chain doesn't contain the click target.                                                                                                    |
| Open an unrelated `popover="auto"` peer | Browser dismisses the existing root chain — only one auto-popover root can be open at a time.                                                                                           |
| Hover-leave (`openOnHover`)             | React-side: `setOpen(false)` after `mouseLeaveDelay` ms with the pointer outside both trigger and surface. The surface is hidden, then unmounted after its exit animations.             |
| Programmatic                            | Consumer sets `open={false}`. The surface is hidden with `hidePopover()` / `close()`, then unmounted after its exit animations.                                                         |

While the surface exits it loses `data-open`. Exit styles must keep it displayed and in the top layer (`transition: display … allow-discrete, overlay … allow-discrete`, or `display` keyframes), and can add `pointer-events: none` so the fading surface ignores clicks.

`useDialogLayerOpenState` listens to the surface's `toggle` events (and, in modal mode, its `cancel` and `close` events), re-attached every time the surface mounts. A close made by the browser calls `setOpen(event, false)`, which updates uncontrolled state and calls `onOpenChange` with the native event (`type: 'toggle'` for a light dismiss, `'close'` for a modal close). Events that echo React's own `showPopover()` / `showModal()` calls are ignored.

Without that mirror, browser-initiated closes would silently drift from React state. A controlled popover must set `open` to `false` in `onOpenChange`: the browser has already closed the surface, so it stays hidden until `open` changes, and a development warning reports the mismatch.

### Nested popovers

When `<Popover>` is rendered as a JSX descendant of another `<Popover>`'s surface, the inner trigger is a DOM descendant of the outer surface. The browser's popover-stack algorithm treats descendant invokers as **stack ancestors**: opening the inner does **not** dismiss the outer, Escape closes the topmost separately user-activated popover one at a time (layers opened programmatically without a separate user activation can share a browser close watcher and close together), and click-outside dismisses the entire chain at once. No special wiring is needed — the JSX nesting is the signal.

### What `popover="auto"` does _not_ give you

- **Multiple unrelated popovers open at once.** Auto enforces a single-root stack. If you need that, the headless package needs another mode (intentionally not shipped).
- **Custom dismiss timing.** Browser light dismiss runs at platform-defined timings; consumers can't intercept individual dismiss reasons. Use the `toggle` listener (via `onOpenChange`) to react to dismissal, not to prevent it.
- **Scroll-to-close.** The HTML Popover spec doesn't dismiss on scroll. Re-introduce in consumer code if needed by listening to scroll and calling `setOpen(false)`.

## Controlled vs uncontrolled

### Uncontrolled

```tsx
<Popover defaultOpen={false} positioning="below-start">
  <PopoverTrigger>
    <button>Open</button>
  </PopoverTrigger>
  <PopoverSurface>…content…</PopoverSurface>
</Popover>
```

### Controlled

```tsx
const [open, setOpen] = React.useState(false);

<Popover open={open} onOpenChange={(_, data) => setOpen(data.open)} positioning={{ position: 'below', align: 'start' }}>
  <PopoverTrigger>
    <button>Open</button>
  </PopoverTrigger>
  <PopoverSurface>…content…</PopoverSurface>
</Popover>;
```

### Without a trigger

Without a `PopoverTrigger`, only `open` (or `defaultOpen`) opens the surface. `positioning.target` takes an element, not a ref, so store the anchor with a callback ref in state; it only chooses where the surface is anchored. This matches the `WithoutTrigger` story:

```tsx
const [open, setOpen] = React.useState(false);
const [anchor, setAnchor] = React.useState<HTMLButtonElement | null>(null);

<>
  <button ref={setAnchor} onClick={() => setOpen(value => !value)}>
    Toggle popover
  </button>
  <Popover open={open} onOpenChange={(_, data) => setOpen(data.open)} positioning={{ target: anchor }}>
    <PopoverSurface>…</PopoverSurface>
  </Popover>
</>;
```

`onOpenChange` keeps `open` in sync when the browser light-dismisses the surface. To move an open surface to another anchor, pass a different `target` or call `positioningRef.current.setTarget(element)`; neither changes `open`.

## RTL support

The CSS path uses _logical_ properties throughout (`block-start`, `block-end`, `inline-start`, `inline-end`, `margin-inline-start`, …), so placement follows the surface's containing block direction. The JavaScript path reads the `dir` of the nearest `Provider` (from `./provider`). In both, placement semantics flip correctly in RTL:

- `position: 'before'` anchors on the inline-start side — left in LTR, right in RTL.
- `align: 'start'` on `above` / `below` aligns to the inline-start edge. For example, `positioning="below-start"` aligns the surface's left edge with the anchor's left edge in LTR, and its right edge with the anchor's right edge in RTL.
- Positions are logical only (`'above' | 'below' | 'before' | 'after'`); there are no physical `left` / `right` positions. `top` / `bottom` are alignments for `before` / `after`, e.g. `positioning="after-top"` or `{ position: 'before', align: 'bottom' }`.

## Native API surface

The package relies on these native browser APIs:

- **HTML Popover API** — `popover="auto"` + `showPopover()` + the `toggle` event for top-layer elevation, light dismiss, and state mirroring. Feature-detected; without it a non-modal surface can't enter the top layer and a development warning asks for a polyfill. SSR-safe.
- **`<dialog>` `showModal()`** — only with `inertTrapFocus={true}`.
- **CSS Anchor Positioning** — `anchor-name`, `position-anchor`, `position-area`, `anchor-size()`, `position-try-fallbacks`. Optional: without it, `usePositioning` uses the JavaScript engine, so no polyfill is needed.

## Notes

- **Two modes**: a non-modal surface always renders with `popover="auto"`, so the browser owns light dismiss and the popover-stack semantics; `inertTrapFocus` switches to a modal `<dialog>`. There is no `popover="manual"` mode — consumers that need React-driven dismiss timing or multiple unrelated popovers open at once should not use this component (or should fork the dismiss layer). A `mode` prop is proposed in [top-layer-spec.md](./top-layer-spec.md) but not shipped.
- **Nested popovers**: nesting is JSX-nesting. The browser's popover-stack treats the inner trigger's DOM descendancy of the outer surface as the ancestor signal — Escape closes the topmost separately user-activated popover one at a time (programmatically opened layers without a separate user activation can close together), click-outside dismisses the chain.
- **Hover-to-open**: `openOnHover` opens on `mouseenter` of the trigger and _stays_ open while the pointer is over the surface. Closing waits `mouseLeaveDelay` ms; this is one of the React-driven close paths (the surface is hidden, then unmounted after its exit animations).
- **Context popovers**: when `openOnContext={true}`, the surface opens on right-click / Shift+F10 but stays anchored to the trigger (or `positioning.target`). The cursor position isn't exposed through `usePopoverContext`; to anchor at the cursor, pass a `PositioningVirtualElement` built from the `contextmenu` event's `clientX` / `clientY` as `positioning.target`.
- **Positioning is hybrid**: CSS anchor positioning when possible, the JavaScript engine otherwise (see [Positioning](#positioning)). `positioningRef.current.updatePosition()` updates either engine; `positioningRef.current.setTarget(el)` retargets the surface.
