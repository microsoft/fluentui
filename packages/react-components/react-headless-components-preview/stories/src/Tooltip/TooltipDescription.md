A tooltip displays additional information about another component.
The information is displayed above and near the target component.
<br />
Tooltip is not expected to handle interactive content.
If this is necessary behavior, an expand/collapse button + popover should be used instead.
<br />
Hover or focus the buttons in the examples to see their tooltips.

### Escape

Escape closes the topmost open tooltip, as WCAG 1.4.13 requires, without moving
focus. Tooltip handles Escape last: the focused control, its handlers, and any
newer open layer such as a listbox, menu or nested dialog go first, and a tooltip
leaves alone an Escape they prevented. Inside a dialog, the first Escape closes
the tooltip and the next one closes the dialog.

Stopping the Escape (`stopPropagation()`) before it reaches the window counts as
handling it too. An Escape that clears a focused search field is left to the field,
and the next Escape closes the tooltip.

The tooltip is a `popover="manual"` top-layer element that behaves like a native
hint: it also closes on a click outside, when another tooltip or a plain
`popover="hint"` element shows, and when an `auto` popover such as a listbox opens
(not when that open is canceled). Showing it hides a plain `popover="hint"` element
the browser shows, if it opened after a tooltip mounted in the document. Each close is reported once through `onVisibleChange`; a
controlled tooltip whose `visible` stays `true` stays shown.

### Escape in independent applications

When several React applications share a document, use Tooltip's optional
`escapeScope` predicate to say which Escape events belong to its application.
Returning `false` leaves the event untouched by that tooltip. Only eligible shown
tooltips participate in newest-tooltip selection.

The application must define ownership. DOM ancestry alone does not distinguish
React roots or portals: include owned portal regions, and exclude foreign mount
regions even when they are inside the application's DOM. For example, with refs
to the application's root, an owned portal region, and a foreign mount region,
the closest matching boundary can determine ownership:

```tsx
const escapeScope = (event: KeyboardEvent) => {
  const boundary = event
    .composedPath()
    .find(
      target =>
        target === applicationRoot.current ||
        target === ownedPortalRegion.current ||
        target === foreignMountRegion.current,
    );
  return boundary !== undefined && boundary !== foreignMountRegion.current;
};

<Tooltip content="Help" relationship="description" escapeScope={escapeScope}>
  <button>Trigger</button>
</Tooltip>;
```

Keep the predicate pure; it may be evaluated more than once per Escape. Use the
same ownership rule for all tooltips belonging to an application.

Accepted Escape still closes a tooltip before an enclosing dialog handles it,
including in owned portals. It propagates with `defaultPrevented` set.
Without `escapeScope` (the default), a tooltip takes every Escape in its
document, also from other providers and React roots, so opt in every
tooltip-owning application that needs isolation. There is no wrapper element to
infer ownership from.
