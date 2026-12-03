/** An inline declaration, `<value>!<priority>` (`!` without one) */
const readStyle = (style: CSSStyleDeclaration, name: string): string =>
  `${style.getPropertyValue(name)}!${style.getPropertyPriority(name)}`;

/** Writes an inline declaration that `readStyle` read, one without a value is removed (as an empty value removes it) */
export const writeStyle = (style: CSSStyleDeclaration, name: string, value: string): void =>
  style.setProperty(name, ...(value.split('!') as [string, string]));

/**
 * Records what an engine writes to an element, the inline declarations or (with `attributes`) the attributes. Returns a
 * function that runs a write of the named properties or attributes and records them, before the first write and after
 * each one, and a function that restores what the element had before the first write: only what is still as the engine
 * last wrote it, so that changes since (e.g. by a consumer `style` that changes in the same commit) are kept, and what
 * the engine never wrote isn't restored. Properties must be longhands: restoring a shorthand that the element didn't
 * have would remove all of its longhands.
 */
export function snapshot(
  element: HTMLElement,
  attributes?: boolean,
): [record: <T>(names: string[], write: () => T) => T, restore: () => void] {
  const read = (name: string) => (attributes ? element.getAttribute(name) : readStyle(element.style, name));
  // The value before the first write and after the last one
  const records = new Map<string, (string | null)[]>();

  return [
    (names, write) => {
      names.forEach(name => records.has(name) || records.set(name, [read(name)]));
      const result = write();
      names.forEach(name => (records.get(name)![1] = read(name)));
      return result;
    },
    () =>
      records.forEach(([value, last], name) => {
        // What changed since the last write is kept, and what the write didn't change isn't written again
        if (read(name) !== last || value === last) {
          return;
        }
        if (attributes) {
          if (value === null) {
            element.removeAttribute(name);
          } else {
            element.setAttribute(name, value);
          }
        } else {
          writeStyle(element.style, name, value!);
        }
      }),
  ];
}
