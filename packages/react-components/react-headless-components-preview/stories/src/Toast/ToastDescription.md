A Toast displays temporary content to the user. Toasts are rendered as a separate surface that can be dismissed by
user action or an application timeout. Toasts are typically used in the following situations:

- Update the user on the status of a task
- Display the progress of a task
- Notify the user to take an action
- Notify the user of an application update
- Warn the user of an error

The Fluent UI Toast component uses an **imperative** API. Once a Toaster has been rendered, you can use the
`useToastController` hook to get access to imperative methods to dispatch a Toast. The Toast component itself
is simply a layout component.

> ⚠️ In order for notifications that use toast to be fully accessible, developers should make the notifications
> available on a permanent surface too. One of the ways to do this in an application is to implement a notification
> centre.

Each `Toaster` position renders `focusgroup="toolbar block itemcontrols"`, so once focus is inside the toasts the Up and
Down arrow keys move between them. Browsers with native `focusgroup` support handle this directly; if your app targets
browsers without native support, initialize the
[`@microsoft/focusgroup-polyfill`](https://www.npmjs.com/package/@microsoft/focusgroup-polyfill) (this Storybook does).
The polyfill skips initialization when native support is present.

## Best practices

### Do

- Configure defaults on the Toaster
- Use the toast for non-critical messages
- Let the user view the toast content in the application after the toast dismissed
- Create a keyboard shortcut to move focus to actionable toasts
- Use `politeness` setting to differentiate urgent and non-urgent messages

### Don't

- Render too many toasts at once
- Use different positions for toasts
- Use more than one Toaster in an application
- Make every toast have `assertive` politeness
