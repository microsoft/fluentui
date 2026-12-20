A time picker (`TimePicker`) lets people type a time of day or pick one from a list of suggested times. It is built on the headless `Combobox`.

Options are generated from `startHour`, `endHour` and `increment`, formatted with `locale`, `hourCycle` and `showSeconds`, and filtered by the typed text. Selecting an option, clearing, or committing typed text calls `onChange` with `value`, `displayValue` and `errorType`. A failed commit keeps the value and reports its `errorType`; pass `freeform={false}` to accept only the listed times.

### Accessible name

Label the input with a `<label htmlFor>` pointing at the TimePicker `id`, or with `aria-label` / `aria-labelledby`.

### Custom option components

`useTimePicker` exposes the generated, filtered options as `state.timeOptions`. Each `TimePickerOption` has a `date`, a unique `key` and formatted `text`. Compose listbox children from this data instead of inspecting or replacing generated React elements. Custom options must support the headless Option selection context, using `key` as their `value` and `text` as their option text.

For example, after calling `useTimePicker(props, ref)`, a wrapper can supply its own Option component while preserving an explicit `listbox.children` override:

```tsx
if (state.listbox && slot.resolveShorthand(props.listbox)?.children === undefined) {
  state.listbox.children = state.timeOptions.map(option => (
    <CustomOption key={option.key} value={option.key} text={option.text}>
      {option.text}
    </CustomOption>
  ));
}
```

Import `slot` from `@fluentui/react-utilities`, then pass the state to `useTimePickerContextValues` and `renderTimePicker` as usual. The default TimePicker continues to render headless Options when no custom composition is supplied.
