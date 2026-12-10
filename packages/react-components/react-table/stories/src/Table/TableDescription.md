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

## Single-selection radio positions

`TableBody` supplies `aria-posinset` and `aria-setsize` automatically when its children are direct `TableRow` elements
(or fragments containing them) and each selectable row has one visible `TableSelectionCell` with `type="radio"`.
Rows without an exposed radio are excluded. `invisible` suppresses the default indicator, but an explicitly supplied
indicator still counts if its radio is exposed to assistive technology. Radio names and keyboard behavior are unchanged.
Nested tables and grids do not inherit the surrounding row's position.

Custom row or cell components, render functions, replaced inputs, and ambiguous visibility (such as a styled, hidden input) do not provide enough information to derive a complete set
safely. In those cases, pass the correct position and set size through `radioIndicator`. For virtualized bodies,
automatic values describe only mounted rows, so override them with the logical item index and total.

> ⚠️ Once there is any kind of keyboard navigation on the component it must follow the
> [aria role="grid" pattern](https://www.w3.org/WAI/ARIA/apg/patterns/grid/examples/data-grids/)
