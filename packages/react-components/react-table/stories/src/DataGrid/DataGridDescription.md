> 💡 This component is a higher level extension of the `Table` primitive components and the `useTableFeatures` hook.
> `DataGrid` is a feature-rich component that uses `useTableFeatures` internally,
> so there should always be full feature parity with what can be
> achieved with primitives. This component is **opinionated** and this is intentional. If the desired scenario can
> be achieved easily and does not vary too much from documented examples, it can be very convenient. If the desired
> scenario varies a lot from the documented examples please use the `Table` components with `useTableFeatures` (or
> another state management solution of choice).

> ⚠️ Feature requests will be accepted, but the team will prioritize overall API scalability and extensibility over
> uncommon features and scenarios.

## Single-selection radio positions

When using single selection, provide each radio's position and the total number of radios through the row's
`selectionCell`. This lets assistive technology announce the radio's position in the set. The `DataGridBody` render
function receives the zero-based index of each row in the rendered (sorted) order as its second argument, for example
`selectionCell={{ radioIndicator: { 'aria-posinset': index + 1, 'aria-setsize': items.length } }}`. Use the total number
of selectable rows for `aria-setsize`. For virtualized or paginated grids, use the logical row position and total rather
than the mounted row count.
