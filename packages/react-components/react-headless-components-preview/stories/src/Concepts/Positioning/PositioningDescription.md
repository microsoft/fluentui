Headless Fluent components that make use of positioning can all be configured in the same way. In this preview package, positioning currently applies to:

- Popover

Components that have slots which are positioned will always expose a `positioning` prop where the positioning of the slot can be configured.

The positioned element exposes its state through attributes, e.g. for styling:

| Attribute                      | Value                                                                                                          |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `data-placement`               | The resolved placement in the format of the `position` and `align` options, e.g. `below-start` or `after-top`  |
| `data-popper-placement`        | The resolved physical placement, e.g. `bottom-start` or `right-start`                                          |
| `data-popper-is-intersecting`  | Present when the element is partially clipped across the top or bottom edge of the target's clipping rectangle |
| `data-popper-escaped`          | Present when the element is fully clipped out of view                                                          |
| `data-popper-reference-hidden` | Present when the target is fully clipped out of view                                                           |

Below you can try out the different positioning options in the playground. Further examples try to explain more clearly different configuration options for the `positioning` prop.
