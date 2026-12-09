# Dialog — Headless Spec

> The source of truth for the full public API (every export, prop, and signature) is
> [`library/etc/dialog.api.md`](../etc/dialog.api.md). This document describes the behavior behind it.

## Overview

Dialog is an overlay container that presents focused content or asks for a decision. The headless Dialog is
headless-native: instead of wrapping the styled `@fluentui/react-dialog` base hooks, it renders a native `<dialog>`
element in the [top layer](./top-layer-spec.md) and lets the browser provide modality, inertness, the `::backdrop`, and
focus restoration. React owns the open state: trigger clicks, Escape, and backdrop clicks go through `onOpenChange` as
requests that can be vetoed. Opens and closes the browser performs itself are reported afterwards as `surfaceToggle`
(see [Events](#events)).

Dialog supports three modal types:

- `modal` (default): the rest of the page is inert; the surface opens with `showModal()`.
- `alert`: a modal dialog with `role="alertdialog"` that can't be dismissed by clicking the backdrop.
- `non-modal`: the page stays interactive; the surface opens as a `popover="manual"` element with `showPopover()`.

## Composition

```
Dialog                (renders no DOM; provides context)
├── DialogTrigger     (optional; clones its single child)
└── DialogSurface     (<dialog>)
    └── DialogBody    (<div>)
        ├── DialogHeader   (<header>, optional)
        │   └── DialogTitle  (<h2>)
        ├── …content
        └── DialogActions  (<div>, optional)
            └── action buttons, optionally wrapped in DialogTrigger
```

`Dialog` expects its children in order: `DialogTrigger` followed by `DialogSurface`, or only `DialogSurface` when the
dialog is opened from outside. Any other child count logs a development warning. A triggerless dialog can be opened
in two ways:

- **Controlled React state**: set `open` to `true`. This works with the default `unmountOnClose`.
- **A native invoker**: the invoker needs a mounted element to target, so set `unmountOnClose={false}` on `Dialog`
  (the closed surface otherwise isn't rendered) and give `DialogSurface` an `id` that matches the invoker's target.
  Which invoker works depends on `modalType`:
  - `popovertarget` works only with `modalType="non-modal"`, which renders the surface with `popover="manual"`. Modal
    and alert surfaces have no `popover` attribute, so `popovertarget` can't open them.
  - `commandfor` with `command="show-modal"` opens a modal surface (`modalType="modal"` or `"alert"`) through the
    browser's `showModal()`.

There is no close-button, subtitle, image, or backdrop subcomponent. Render a close button as a `DialogTrigger` inside
the surface (its `action` defaults to `close` there) and style the backdrop with the native `::backdrop` pseudo-element.

The surface renders inline where it is declared; there is no portal. The top layer, not DOM position, puts it above
the page.

## Props API

### Dialog

| Prop             | Type                                 | Default   | Description                                                                                                                                                                                                                                                                                                |
| ---------------- | ------------------------------------ | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `modalType`      | `'modal' \| 'non-modal' \| 'alert'`  | `'modal'` | Dialog variation. See [Overview](#overview).                                                                                                                                                                                                                                                               |
| `open`           | `boolean`                            | —         | Controlled open state.                                                                                                                                                                                                                                                                                     |
| `defaultOpen`    | `boolean`                            | `false`   | Uncontrolled initial open state.                                                                                                                                                                                                                                                                           |
| `onOpenChange`   | `EventHandler<DialogOpenChangeData>` | —         | Called with `(event, data)` when a user interaction requests an open or close, or the browser opens or closes the surface. Not called when the controlled `open` prop changes. Call `event.preventDefault()` to veto a `triggerClick`, `escapeKeyDown`, or `backdropClick` request. See [Events](#events). |
| `inertTrapFocus` | `boolean`                            | `false`   | Accepted for API parity with v9. Native `showModal()` always makes the rest of the page inert, so this prop doesn't change behavior.                                                                                                                                                                       |
| `unmountOnClose` | `boolean`                            | `true`    | Remove the surface from the DOM after it closes. Removal waits for running, finite animations on the surface and its pseudo-elements.                                                                                                                                                                      |

### DialogTrigger

| Prop     | Type                | Default                                              | Description                                                      |
| -------- | ------------------- | ---------------------------------------------------- | ---------------------------------------------------------------- |
| `action` | `'open' \| 'close'` | `'close'` inside `DialogSurface`, otherwise `'open'` | Whether clicking the child requests to open or close the dialog. |

`DialogSurface`, `DialogBody`, `DialogHeader`, `DialogTitle`, and `DialogActions` accept the native props of their
root element.

## Events

`onOpenChange` receives `(event, data)`, where `data` is `DialogOpenChangeData`:

| `data.type`     | `data.event`                             | When it fires                                                                                                                                             |
| --------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `triggerClick`  | `React.MouseEvent`                       | A `DialogTrigger` child is clicked (keyboard activation of a button counts as a click).                                                                   |
| `escapeKeyDown` | `React.KeyboardEvent<HTMLDialogElement>` | Escape is pressed inside the surface, for every modal type. See [Escape](#escape).                                                                        |
| `backdropClick` | `React.MouseEvent<HTMLDialogElement>`    | A click lands outside the surface's box on a `modal` dialog. Not reported for `alert` or `non-modal`.                                                     |
| `surfaceToggle` | `Event`                                  | The browser has already opened or closed the surface itself, for example through `popovertarget`, `commandfor`, or a `<form method="dialog">` submission. |

For `triggerClick`, `escapeKeyDown`, and `backdropClick`, `data.open` is the requested state. Unless the handler calls
`event.preventDefault()`, Dialog then updates its uncontrolled state; a controlled Dialog must update `open` itself.
Dialog doesn't call `onOpenChange` when the controlled `open` prop changes.

`surfaceToggle` is a notification, not a request: the native `toggle` or `close` event fires after the browser has
changed the surface, so `event.preventDefault()` has no effect. A browser close can't be vetoed; keeping a controlled
`open` at `true` leaves the surface hidden (with a development warning) until `open` changes. A browser open is undone
when a controlled `open` stays `false`. To validate a `<form method="dialog">` before it closes the dialog, call
`preventDefault()` on the form's `submit` event (or the submitter's `click`), not on the subsequent `surfaceToggle`.

## States

| State   | DOM and ARIA                                                                                                                                                                                                                       |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Open    | `<dialog>` in the top layer with `data-open=""` and `data-modal-type="<modalType>"`. `modal` and `alert` add `aria-modal="true"` and lock document scroll; `alert` adds `role="alertdialog"`. `non-modal` adds `popover="manual"`. |
| Exiting | `data-open` is removed. The surface stays mounted until its finite exit animations finish (when `unmountOnClose` is `true`).                                                                                                       |
| Closed  | Not rendered when `unmountOnClose` is `true`; otherwise rendered as a closed `<dialog>`.                                                                                                                                           |

Exit styles must keep the surface displayed and in the top layer, using `display` keyframes or a discrete `display`
transition together with a discrete `overlay` transition.

## Accessibility

### ARIA pattern

```html
<!-- modal -->
<dialog tabindex="-1" aria-modal="true" aria-labelledby="dialog-title-1" data-open="" data-modal-type="modal">
  <div>
    <header><h2 id="dialog-title-1">Title</h2></header>
    …
  </div>
</dialog>

<!-- alert -->
<dialog role="alertdialog" aria-modal="true" …>…</dialog>

<!-- non-modal -->
<dialog popover="manual" …>…</dialog>
```

- The native `<dialog>` element provides the `dialog` role; only `alert` sets an explicit role.
- `DialogTitle` always uses the dialog's generated title id, and `DialogSurface` points `aria-labelledby` at it unless
  you set `aria-label` on the surface. If you don't render a `DialogTitle`, give the surface an accessible name with
  `aria-label` or your own `aria-labelledby`.
- `aria-describedby` is not set automatically; add it to the surface when the dialog has a description.
- A `DialogTrigger` that opens the dialog gets `aria-haspopup="dialog"`.

### Focus management

- **On open**, the browser runs the native `<dialog>` focusing steps: focus moves to a descendant with the HTML
  `autofocus` attribute, otherwise to the first focusable element in the surface, or to the surface itself
  (`tabindex="-1"`) when it has none. This applies to `modal` and `alert` dialogs (`showModal()`) and to `non-modal`
  ones (`showPopover()` on the `<dialog>` element). To choose the initial element, use the HTML `autofocus` attribute
  (not React's `autoFocus` prop, which focuses on mount, before the surface is shown), or focus it from a `useEffect`
  that runs when `open` becomes `true`.
- **While open**, `modal` and `alert` dialogs keep focus inside the surface because the browser makes the rest of the
  page inert. Tab can still reach the browser UI, as the HTML dialog spec defines. A `non-modal` dialog doesn't trap
  focus; when the surface itself is focused, Tab moves to its first focusable descendant.
- **On close**, focus returns to the element that was focused before the dialog opened, usually the trigger.

### Escape

Escape is owned by React for every modal type. For `modal` and `alert`, the surface prevents the native `cancel`
event so the browser doesn't close the dialog on its own. Escape pressed inside the surface then calls `onOpenChange`
with `type: 'escapeKeyDown'` and `open: false`, which the consumer can veto.

An Escape that a nested layer already handled (for example, an open `Tooltip`, `Popover`, or nested `Dialog`, or a
control that prevents the event) doesn't close the dialog.

### Backdrop

`modal` dialogs request to close when a click lands outside the surface's bounding box, which is where the native
`::backdrop` is. `alert` dialogs ignore backdrop clicks. `non-modal` dialogs open with `showPopover()` and don't
report `backdropClick`; their `::backdrop` still exists but is transparent and non-interactive by default. Scope
modal-only dimming styles to `dialog:modal::backdrop`.

## Keyboard Navigation

| Key               | Action                                                                                                               |
| ----------------- | -------------------------------------------------------------------------------------------------------------------- |
| **Tab**           | Moves through focusable content. In `modal` and `alert` dialogs, focus can't reach the inert page behind the dialog. |
| **Shift + Tab**   | Moves backward through focusable content.                                                                            |
| **Escape**        | Requests to close the dialog (`escapeKeyDown`), unless a nested layer handled it.                                    |
| **Enter / Space** | Activates the focused button. Activating a `DialogTrigger` reports `triggerClick`.                                   |

## Controlled vs Uncontrolled

### Uncontrolled

```tsx
<Dialog>
  <DialogTrigger>
    <button>Open dialog</button>
  </DialogTrigger>
  <DialogSurface>
    <DialogBody>
      <DialogHeader>
        <DialogTitle>Confirm action</DialogTitle>
      </DialogHeader>
      <p>Are you sure?</p>
      <DialogActions>
        <DialogTrigger>
          <button>Cancel</button>
        </DialogTrigger>
        <button onClick={handleConfirm}>Confirm</button>
      </DialogActions>
    </DialogBody>
  </DialogSurface>
</Dialog>
```

### Controlled

```tsx
const [open, setOpen] = React.useState(false);

<Dialog open={open} onOpenChange={(event, data) => setOpen(data.open)}>
  <DialogTrigger>
    <button>Open</button>
  </DialogTrigger>
  <DialogSurface>
    <DialogBody>
      <DialogTitle>Title</DialogTitle>
      <p>Content</p>
      <DialogActions>
        <button onClick={() => setOpen(false)}>Close</button>
      </DialogActions>
    </DialogBody>
  </DialogSurface>
</Dialog>;
```

To keep the dialog open after a `triggerClick`, `escapeKeyDown`, or `backdropClick` request, call
`event.preventDefault()` in `onOpenChange` (uncontrolled) or don't update `open` (controlled). A `surfaceToggle` close
can't be vetoed; see [Events](#events).

## Positioning and layout

Dialog layout is not a headless concern. The surface is a top-layer `<dialog>`, so the browser centers it by default
(UA styles) and stacks it above the page without a portal or z-index. Size, placement, the `::backdrop`, the action
layout, body scrolling, and RTL mirroring are consumer CSS; use logical properties so the layout mirrors in RTL.

## Notes

- **Nested dialogs**: a `Dialog` inside another dialog's surface opens on top of it in the top layer; Escape closes only
  the topmost one.
- **Action buttons**: plain buttons don't close the dialog. Wrap them in `DialogTrigger`, or update the controlled
  `open` state.
- **Browser support**: a `non-modal` surface needs the Popover API. Without it the surface doesn't open and a
  development warning is logged, so load a Popover API polyfill for older browsers. `modal` and `alert` only need
  `<dialog>` `showModal()`. See the [top-layer spec](./top-layer-spec.md).
