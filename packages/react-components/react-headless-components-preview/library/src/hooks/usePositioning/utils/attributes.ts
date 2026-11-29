/** The value before the first write and the value of the latest write */
type Write = { original: string | null; latest: string | null };

const writesByElement = new WeakMap<HTMLElement, Map<string, Write>>();

/** Sets an attribute, `null` removes it, and records the write so that `restoreAttribute()` can undo it */
export function writeAttribute(element: HTMLElement, name: string, value: string | null): void {
  const current = element.getAttribute(name);
  if (current === value) {
    return;
  }
  let writes = writesByElement.get(element);
  if (!writes) {
    writes = new Map();
    writesByElement.set(element, writes);
  }
  const write = writes.get(name);
  writes.set(name, { original: write ? write.original : current, latest: value });
  if (value === null) {
    element.removeAttribute(name);
  } else {
    element.setAttribute(name, value);
  }
}

/** Restores an attribute to its value before the first write, unless it wasn't written or was changed since */
export function restoreAttribute(element: HTMLElement, name: string): void {
  const writes = writesByElement.get(element);
  const write = writes?.get(name);
  if (!write) {
    return;
  }
  writes!.delete(name);
  if (element.getAttribute(name) !== write.latest) {
    return;
  }
  if (write.original === null) {
    element.removeAttribute(name);
  } else {
    element.setAttribute(name, write.original);
  }
}
