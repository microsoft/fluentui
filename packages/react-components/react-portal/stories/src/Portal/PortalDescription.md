A portal renders content outside of a DOM tree, at the end of the document. This allows content to escape traditional boundaries caused by `"overflow: hidden"` CSS rules and keeps it on the top without using `z-index` rules. This is useful for example in `Menu` and `Tooltip` scenarios, where the content should always overlay everything else.

`Portal` component is a thin wrapper around React's [`ReactDOM.createPortal()`](https://reactjs.org/docs/portals.html) that propagates Fluent styling (allows to use `tokens`) and text-direction handling to the content. You can identify DOM created by `Portal` by looking for the `data-portal-node` attribute.

### Rendering into an existing element

Pass an element as `mountNode` to render the content directly into that element, instead of into a mount node that `Portal` creates.

Don't pass the same element to a component and to a component nested in it, such as a `Menu` and its submenu. Both render directly into that element, and Fluent cannot tell that the nested content belongs to the component that opened it. The `Menu` then treats the pointer moving onto its submenu, and a click on a submenu item, as outside the menu and closes. Passing `document.body` as `mountNode` to both behaves the same way.

To render several portals into one element, don't pass an element as `mountNode`, and pass the element to `PortalMountNodeProvider` instead. Each `Portal` inside it creates its own mount node in that element, as it does in `document.body` by default, so nested components keep working.

```tsx
import { PortalMountNodeProvider } from '@fluentui/react-components';

const App = ({ container }: { container: HTMLElement }) => (
  <PortalMountNodeProvider value={container}>
    {/* Components that render portals, nested ones included */}
  </PortalMountNodeProvider>
);
```
