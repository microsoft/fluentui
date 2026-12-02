/**
 * Records the inline declarations and the attributes of an element before an engine writes them. Returns a function
 * that records what the engine wrote (e.g. once its writes are complete), and a function that restores what the element
 * had before. Until the writes are recorded everything is restored, afterwards only what wasn't changed since (e.g. by
 * a consumer `style` that changes in the same commit). Properties must be longhands: restoring a shorthand that the
 * element didn't have would remove all of its longhands.
 */
export function snapshot(
  element: HTMLElement,
  properties: string[],
  attributes: string[],
  restoreEmpty?: boolean,
): [record: () => void, restore: () => void] {
  const { style } = element;
  // A declaration is `<value>!<priority>`, `!` without one
  const read = () => [
    ...properties.map(property => `${style.getPropertyValue(property)}!${style.getPropertyPriority(property)}`),
    ...attributes.map(name => element.getAttribute(name)),
  ];
  const original = read();
  let written: (string | null)[] | undefined;

  return [
    () => {
      written = read();
    },
    () => {
      const current = read();
      original.forEach((value, index) => {
        // With `restoreEmpty`, an empty declaration may be a reset of an update that is still measuring (e.g. of
        // `autoSize`), and it is restored too
        if (written && current[index] !== written[index] && !(restoreEmpty && current[index] === '!')) {
          return;
        }
        if (index < properties.length) {
          const [declaration, priority] = value!.split('!');
          if (declaration) {
            style.setProperty(properties[index], declaration, priority);
          } else {
            style.removeProperty(properties[index]);
          }
        } else {
          const name = attributes[index - properties.length];
          if (value === null) {
            element.removeAttribute(name);
          } else {
            element.setAttribute(name, value);
          }
        }
      });
    },
  ];
}
