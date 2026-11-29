/** The value before the first write, the value read back after the latest write, and the writer of the latest write */
type Write<T> = { original: T; latest: string | null; writer: ElementWriter };
type StyleValue = [value: string, priority: string];
type ElementWrites = {
  styles: Map<string, Write<StyleValue>>;
  attributes: Map<string, Write<string | null>>;
  released: boolean;
};

const writesByElement = new WeakMap<HTMLElement, ElementWrites>();

const readDeclaration = (style: CSSStyleDeclaration, property: string): StyleValue => [
  style.getPropertyValue(property),
  style.getPropertyPriority(property),
];

/** Comparable form of a declaration, `null` when there is none */
const serialize = ([value, priority]: StyleValue): string | null => (value ? `${value}!${priority}` : null);

const readStyle = (style: CSSStyleDeclaration, property: string): string | null =>
  serialize(readDeclaration(style, property));

const longhandsByProperty = new Map<string, string[]>();

/** The declarations that writing the property sets, a shorthand sets its longhands */
const getLonghands = (element: HTMLElement, property: string): string[] => {
  let longhands = longhandsByProperty.get(property);
  if (!longhands) {
    // A probe per lookup, so that no declaration (and its document) outlives it
    const probe = element.ownerDocument.createElement('div').style;
    probe.setProperty(property, 'inherit');
    longhands = probe.length ? Array.from({ length: probe.length }, (_, index) => probe[index]) : [property];
    longhandsByProperty.set(property, longhands);
  }
  return longhands;
};

const getWrites = (element: HTMLElement): ElementWrites => {
  let writes = writesByElement.get(element);
  if (!writes) {
    writes = { styles: new Map(), attributes: new Map(), released: false };
    writesByElement.set(element, writes);
  }
  return writes;
};

const track = <T>(
  map: Map<string, Write<T>>,
  key: string,
  original: T,
  latest: string | null,
  writer: ElementWriter,
) => {
  const previous = map.get(key);
  map.set(key, { original: previous ? previous.original : original, latest, writer });
};

/** Restores the recorded writes that the filter accepts, unless they were changed since */
const restore = (
  element: HTMLElement,
  writes: ElementWrites,
  filter: (write: Write<unknown>, name: string, latest: string | null) => boolean,
) => {
  const { style } = element;
  writes.styles.forEach((write, property) => {
    if (!filter(write, property, write.latest)) {
      return;
    }
    writes.styles.delete(property);
    const [value, priority] = write.original;
    if (readStyle(style, property) !== write.latest) {
      return;
    }
    if (value) {
      style.setProperty(property, value, priority);
    } else {
      style.removeProperty(property);
    }
  });
  writes.attributes.forEach((write, name) => {
    if (!filter(write, name, write.latest === null ? null : serialize([write.latest, '']))) {
      return;
    }
    writes.attributes.delete(name);
    if (element.getAttribute(name) !== write.latest) {
      return;
    }
    if (write.original === null) {
      element.removeAttribute(name);
    } else {
      element.setAttribute(name, write.original);
    }
  });
};

export interface ElementWriter {
  /** Sets an inline style, an empty value removes it */
  setStyle(property: string, value?: string): void;
  /** Sets an inline style unless the element has a declaration of it that positioning didn't write */
  setDefaultStyle(property: string, value: string): void;
  /** Sets an attribute, `null` removes it */
  setAttribute(name: string, value: string | null): void;
  /**
   * Restores what previous writers of the element (e.g. of a replaced position manager) wrote and this one didn't
   * write since, unless it was changed since. Keeps the styles and attributes that this writer is going to rewrite,
   * a `[name, value]` entry keeps the one only while a previous writer last wrote that value to it.
   */
  releasePrevious(keep?: (string | [name: string, value: string])[]): void;
  /** Stops this writer from writing (e.g. the in-flight update of a disposed position manager) */
  stop(): void;
}

/**
 * Writes inline styles and attributes to an element, and records them so that `releasePositioningContainer()` can restore
 * what the element had before. Once the element is released, the writer doesn't write anymore.
 */
export function createElementWriter(element: HTMLElement): ElementWriter {
  const writes = getWrites(element);
  let stopped = false;

  const writer: ElementWriter = {
    setStyle(property, value = '') {
      if (writes.released || stopped) {
        return;
      }
      const { style } = element;
      const longhands = getLonghands(element, property);
      const before = longhands.map(name => readDeclaration(style, name));
      style.setProperty(property, value);
      // Track the declarations that the write changed, and take over the ones that it rewrote
      longhands.forEach((name, index) => {
        const latest = readStyle(style, name);
        if (latest !== serialize(before[index]) || writes.styles.has(name)) {
          track(writes.styles, name, before[index], latest, writer);
        }
      });
    },
    setDefaultStyle(property, value) {
      const current = readStyle(element.style, property);
      if (!current || current === writes.styles.get(property)?.latest) {
        writer.setStyle(property, value);
      }
    },
    setAttribute(name, value) {
      if (writes.released || stopped) {
        return;
      }
      const original = element.getAttribute(name);
      if (value === null) {
        element.removeAttribute(name);
      } else {
        element.setAttribute(name, value);
      }
      track(writes.attributes, name, original, element.getAttribute(name), writer);
    },
    releasePrevious(keep = []) {
      if (!writes.released && !stopped) {
        restore(
          element,
          writes,
          (write, name, latest) =>
            write.writer !== writer &&
            !keep.some(entry =>
              typeof entry === 'string' ? entry === name : entry[0] === name && latest === serialize([entry[1], '']),
            ),
        );
      }
    },
    stop() {
      stopped = true;
    },
  };
  return writer;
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
  restore(element, writes, () => true);
}
