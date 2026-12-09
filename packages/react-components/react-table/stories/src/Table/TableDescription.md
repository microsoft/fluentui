> 💡 This component is considered **low-level** and should be used when there is a need for more **customization** and
> support for **non-standard features**. Please check out the **DataGrid component**
> if you don't need lots of customization and rely on common features. There is less work involved and you will benefit
> from first class Microsoft design and accessibility support.

A Table displays sets of two-dimensional data. The primitive components can be fully customized to support different
feature sets. The library provides a default `useTableFeatures` hook that handles the business logic and state management of common
features. There is no obligation to use our hook with these components, we've created it for convenience.

The `useTableFeatures` hook was designed with feature composition in mind. This means that they are composed using
plugins hooks such as `useTableSort` and `useTableSelection` as a part of `useTableFeatures`. This means
that as the feature set expands, users will not need to pay the bundle size price for features that they do not intend
to use. Please consult the usage examples below for more details.

## Managed single selection

`TableSingleSelectionBody` manages the rows, selection cells, and radio set-position metadata for a complete ordered
collection. Provide stable unique row IDs, a selection label for each item, and the columns to render. Apply sorting
and filtering before passing `items`. The body does not support virtualized subsets or remote totals; for those cases,
use a component that owns the logical collection and can provide its complete membership.

The selection header cell remains part of the caller-owned header:

```tsx
<Table aria-label="Files">
  <TableHeader>
    <TableRow>
      <TableSelectionCell type="radio" invisible />
      <TableHeaderCell>File</TableHeaderCell>
    </TableRow>
  </TableHeader>
  <TableSingleSelectionBody
    items={items}
    columns={columns}
    getRowId={item => item.id}
    getSelectionLabel={item => `Select ${item.name}`}
  />
</Table>
```

> ⚠️ Once there is any kind of keyboard navigation on the component it must follow the
> [aria role="grid" pattern](https://www.w3.org/WAI/ARIA/apg/patterns/grid/examples/data-grids/)
