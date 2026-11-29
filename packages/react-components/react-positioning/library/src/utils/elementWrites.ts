/** The value before the first write, and the value read back after the latest write */
type Write<T> = { original: T; latest: string | null };
type StyleValue = [value: string, priority: string];
type ElementWrites = {
  styles: Map<string, Write<StyleValue>>;
  attributes: Map<string, Write<string | null>>;
  released: boolean;
};

const writesByElement = new WeakMap<HTMLElement, ElementWrites>();

const NO_DECLARATION: StyleValue = ['', ''];

const readDeclaration = (style: CSSStyleDeclaration, property: string): StyleValue => [
  style.getPropertyValue(property),
  style.getPropertyPriority(property),
];

/** Comparable form of a declaration, `null` when there is none */
const serialize = ([value, priority]: StyleValue): string | null => (value ? `${value}!${priority}` : null);

const readStyle = (style: CSSStyleDeclaration, property: string): string | null =>
  serialize(readDeclaration(style, property));

/** The inline declarations of the style, a shorthand is enumerated as its longhands */
const readDeclarations = (style: CSSStyleDeclaration): Map<string, StyleValue> => {
  const declarations = new Map<string, StyleValue>();
  for (let index = 0; index < style.length; index++) {
    declarations.set(style[index], readDeclaration(style, style[index]));
  }
  return declarations;
};

const getWrites = (element: HTMLElement): ElementWrites => {
  let writes = writesByElement.get(element);
  if (!writes) {
    writes = { styles: new Map(), attributes: new Map(), released: false };
    writesByElement.set(element, writes);
  }
  return writes;
};

const track = <T>(map: Map<string, Write<T>>, key: string, original: T, latest: string | null) => {
  const previous = map.get(key);
  map.set(key, { original: previous ? previous.original : original, latest });
};

export interface ElementWriter {
  /** Sets an inline style, an empty value removes it */
  setStyle(property: string, value?: string): void;
  /** Sets an attribute, `null` removes it */
  setAttribute(name: string, value: string | null): void;
  /** Restores a style that was written to its value before the first write, unless it was changed since */
  restoreStyle(property: string): void;
}

/**
 * Writes inline styles and attributes to an element, and records them so that `releasePositioningContainer()` can restore
 * what the element had before. Once the element is released, the writer doesn't write anymore.
 */
export function createElementWriter(element: HTMLElement): ElementWriter {
  const writes = getWrites(element);

  return {
    setStyle(property, value = '') {
      if (writes.released) {
        return;
      }
      const { style } = element;
      // Track the declarations that the write changed, a shorthand changes its longhands
      const before = readDeclarations(style);
      style.setProperty(property, value);
      const after = readDeclarations(style);
      new Set([...before.keys(), ...after.keys()]).forEach(name => {
        const original = before.get(name) ?? NO_DECLARATION;
        const latest = readStyle(style, name);
        if (latest !== serialize(original)) {
          track(writes.styles, name, original, latest);
        }
      });
    },
    setAttribute(name, value) {
      if (writes.released) {
        return;
      }
      const original = element.getAttribute(name);
      if (value === null) {
        element.removeAttribute(name);
      } else {
        element.setAttribute(name, value);
      }
      track(writes.attributes, name, original, element.getAttribute(name));
    },
    restoreStyle(property) {
      const write = writes.styles.get(property);
      if (writes.released || !write) {
        return;
      }
      writes.styles.delete(property);
      const { style } = element;
      if (readStyle(style, property) !== write.latest) {
        return;
      }
      const [value, priority] = write.original;
      if (value) {
        style.setProperty(property, value, priority);
      } else {
        style.removeProperty(property);
      }
    },
  };
}

/**
 * Restores the inline styles and attributes that positioning wrote to the element, unless they were changed since, and
 * stops the existing writers of the element (e.g. of in-flight position updates) from writing.
 * Call it when the element stops being positioned, the position managers created later write to it again.
 *
 * @internal
 */
export function releasePositioningContainer(element: HTMLElement): void {
  const writes = writesByElement.get(element);
  if (!writes) {
    return;
  }
  writesByElement.delete(element);
  writes.released = true;

  const { style } = element;
  writes.styles.forEach(({ original: [value, priority], latest }, property) => {
    if (readStyle(style, property) !== latest) {
      return;
    }
    if (value) {
      style.setProperty(property, value, priority);
    } else {
      style.removeProperty(property);
    }
  });
  writes.attributes.forEach(({ original, latest }, name) => {
    if (element.getAttribute(name) !== latest) {
      return;
    }
    if (original === null) {
      element.removeAttribute(name);
    } else {
      element.setAttribute(name, original);
    }
  });
}
