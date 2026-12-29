A data grid displays tabular data that users can navigate cell by cell, sort and select. It follows the ARIA `grid` pattern: a single tab stop for the whole grid, and arrow keys to move between the cells.

The headless data grid adds no styles, icons or motion. Compose it from these parts:

- `DataGridHeader` and `DataGridBody` — group the rows. `DataGridBody` calls its `children` render function for each row
- `DataGridRow` — a row. Its `children` render function is called for each column. With selection enabled the row renders a `DataGridSelectionCell`
- `DataGridHeaderCell`, `DataGridCell` and `DataGridSelectionCell` — the cells

The items, columns, sorting and selection are configured on the `DataGrid`. Use `createTableColumn` to describe the columns.

### Keyboard navigation

Navigation relies on the web-platform `focusgroup` attribute rather than Tabster. In browsers without native support, load a focusgroup polyfill such as [`@microsoft/focusgroup-polyfill`](https://www.npmjs.com/package/@microsoft/focusgroup-polyfill).

`focusgroup` has no two-dimensional grid model, so the data grid combines it with a few DOM based interactions:

| Focus mode       | Keys                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cell` (default) | `ArrowLeft` and `ArrowRight` move between the cells (`focusgroup="toolbar inline"`). `ArrowUp` and `ArrowDown` move to the cell in the same column of the adjacent row. `Home` and `End` move to the first and last cell of the row, from the cells, the sort buttons, the selection indicators and action buttons (buttons without another `role`, and inputs of type `button`, `submit` and `reset`). `Ctrl+Home` and `Ctrl+End` move to the first and last focusable element of the grid. |
| `row_unstable`   | `ArrowUp` and `ArrowDown` move between the rows (`focusgroup="toolbar block"`). The content of the cells is part of the tab order.                                                                                                                                                                                                                                                                                                                                                           |
| `none`           | No keyboard navigation is added.                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

Other widgets in the cells, such as a `Dropdown` or the tabs of a tab list, editable content, the items of nested focusgroups such as a `Toolbar`, and elements that opt out with `focusgroup="none"` keep the keys they handle. With native `focusgroup` support, native radio groups in the cells keep the arrow keys. The radio selection indicators do not: the vertical arrow keys move to the adjacent row, and the horizontal arrow keys stop at the edges of the row. The focusgroup polyfill handles the keys before the handlers that React delegates to its root, so with the polyfill, wrap native radio groups and other widgets that handle these keys in an element with `focusgroup="none"`. The column resize handles opt out of the focusgroup with `focusgroup="none"` on the handle itself, so that they keep the horizontal arrow keys while resizing a column with the keyboard, also when the handle from `columnSizing_unstable.getTableHeaderCellProps` is forwarded or wrapped in a custom `aside`. The header row re-renders while a column is resized, so the props that its render function forwards from `getTableHeaderCellProps` stay current.

The `composite` focus mode and the `group` focus mode of cells rely on Tabster and are not available.

### Data attributes

| Element                 | Attribute             | Values                                                       |
| ----------------------- | --------------------- | ------------------------------------------------------------ |
| `DataGrid`              | `data-focus-mode`     | `cell` / `row_unstable` / `none`                             |
| `DataGrid`              | `data-selection-mode` | `single` / `multiselect`, absent without selection           |
| `DataGrid`              | `data-sortable`       | present when the grid is sortable                            |
| `DataGridRow`           | `data-selected`       | present while the row is selected                            |
| `DataGridRow`           | `data-header-row`     | present for the rows of the `DataGridHeader`                 |
| `DataGridHeaderCell`    | `data-sortable`       | present when the column is sortable                          |
| `DataGridHeaderCell`    | `data-sort-direction` | `ascending` / `descending`, absent when not sorted           |
| `DataGridSelectionCell` | `data-checked`        | `''` when checked, `mixed` when partially checked            |
| `DataGridSelectionCell` | `data-selection-type` | `checkbox` / `radio`                                         |
| `DataGridSelectionCell` | `data-invisible`      | present while the cell is hidden visually but takes up space |

### Accessibility

The selection indicators are native inputs. Give them an accessible name with the `selectionCell` slot of `DataGridRow`, for example `selectionCell={{ checkboxIndicator: { 'aria-label': 'Select row' } }}`.
