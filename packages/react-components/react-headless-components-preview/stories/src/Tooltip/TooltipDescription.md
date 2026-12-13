A tooltip displays additional information about another component.
The information is displayed above and near the target component.
<br />
Tooltip is not expected to handle interactive content.
If this is necessary behavior, an expand/collapse button + popover should be used instead.
<br />
Hover or focus the buttons in the examples to see their tooltips.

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
Without `escapeScope`, tooltips retain document-wide Escape handling, so opt in
every tooltip-owning application that needs isolation. Native browser dismissal
of `hint` popovers still applies if no handler prevents Escape.
