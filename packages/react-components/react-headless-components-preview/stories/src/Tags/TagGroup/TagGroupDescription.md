A TagGroup is a container that coordinates dismissal and selection across one or more `Tag` children.

Arrow-key navigation comes from the native `focusgroup` attribute: `TagGroup` renders `focusgroup="toolbar inline wrap"`, so Left and Right move between tags and wrap at the ends. Browsers with native `focusgroup` support handle this directly; if your app targets browsers without native support, initialize the [`@microsoft/focusgroup-polyfill`](https://www.npmjs.com/package/@microsoft/focusgroup-polyfill) (this Storybook does). The polyfill skips initialization when native support is present.

The headless `TagGroup` doesn't restore focus after a tag is dismissed: when the focused tag is removed, focus falls back to the document. Manage focus yourself after a dismissal, for example with refs, as the Dismiss example does when the last tag is removed.
