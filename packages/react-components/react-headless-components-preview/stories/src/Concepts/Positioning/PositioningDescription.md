Headless Fluent components that make use of positioning can all be configured in the same way. In this preview package, positioning currently applies to the following, configured through the `positioning` prop of the listed owner:

- Popover and TeachingPopover: `positioning` on the root component
- InfoLabel and InfoButton (built on Popover): through the popover slot, `<InfoButton popover={{ positioning }} />` or `<InfoLabel infoButton={{ popover: { positioning } }} />`
- AvatarGroup overflow (built on Popover): `positioning` on `AvatarGroupPopover`, not on `AvatarGroup`
- Menu
- Tooltip
- Dropdown, Combobox and TimePicker (listbox)
- TagPicker
- DatePicker (calendar popup)

Unless noted above, `positioning` is a prop of the root component.

The positioned element exposes its state through attributes, e.g. for styling:

| Attribute                      | Value                                                                                                          |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `data-placement`               | The resolved placement in the format of the `position` and `align` options, e.g. `below-start` or `after-top`  |
| `data-popper-placement`        | The resolved physical placement, e.g. `bottom-start` or `right-start`                                          |
| `data-popper-is-intersecting`  | Present when the element is partially clipped across the top or bottom edge of the target's clipping rectangle |
| `data-popper-escaped`          | Present when the element is fully clipped out of view                                                          |
| `data-popper-reference-hidden` | Present when the target is fully clipped out of view                                                           |

Below you can try out the different positioning options in the playground. Further examples try to explain more clearly different configuration options for the `positioning` prop.
