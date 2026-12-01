type StyleValue = [value: string, priority: string];

/**
 * The value before the first write of any owner, the value read back after the latest write, and the latest value of
 * each owner that holds it, in the order of their latest writes. Owners are the writers of position managers and the
 * hooks that write the container themselves (e.g. with CSS anchor positioning), so that what each of them writes is
 * restored to what another one wrote, never saved as what the consumer had.
 */
type Write<T> = { original: T; latest: string | null; values: Map<object, T> };

type ElementWrites = {
  styles: Map<string, Write<StyleValue>>;
  attributes: Map<string, Write<string | null>>;
  /** The writers of position managers and their claimants, until they are released */
  writers: Map<ElementWriter, object | undefined>;
};

/** How the values of a kind of write (inline style declarations or attributes) are read, compared and applied */
type Kind<T> = {
  read(element: HTMLElement, name: string): T;
  serialize(value: T): string | null;
  apply(element: HTMLElement, name: string, value: T): void;
};

/**
 * What releasing an owner does to a value that it holds: releases it, hands it over without restoring to the owner that
 * is going to rewrite it, or nothing
 */
type Release = 'release' | 'keep' | false;

const writesByElement = new WeakMap<HTMLElement, ElementWrites>();
/** Writers that were stopped (e.g. of a disposed position manager), the others are still positioning their element */
const stoppedWriters = new WeakSet<object>();

const readDeclaration = (style: CSSStyleDeclaration, property: string): StyleValue => [
  style.getPropertyValue(property),
  style.getPropertyPriority(property),
];

/** Comparable form of a declaration, `null` when there is none */
const serialize = ([value, priority]: StyleValue): string | null => (value ? `${value}!${priority}` : null);

const STYLE: Kind<StyleValue> = {
  read: (element, property) => readDeclaration(element.style, property),
  serialize,
  apply: (element, property, [value, priority]) => {
    if (value) {
      element.style.setProperty(property, value, priority);
    } else {
      element.style.removeProperty(property);
    }
  },
};

const ATTRIBUTE: Kind<string | null> = {
  read: (element, name) => element.getAttribute(name),
  serialize: value => value,
  apply: (element, name, value) => {
    if (value === null) {
      element.removeAttribute(name);
    } else {
      element.setAttribute(name, value);
    }
  },
};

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
    writes = { styles: new Map(), attributes: new Map(), writers: new Map() };
    writesByElement.set(element, writes);
  }
  return writes;
};

/**
 * Records that the owner holds the value that it wrote, `before` is the value before the write. The value before the
 * first write stays the original, unless it was changed since the latest write (e.g. by a consumer between the writes
 * of a replaced and a new position manager): then the value before this write is, and the values of the other owners
 * were overwritten.
 */
const record = <T>(
  element: HTMLElement,
  map: Map<string, Write<T>>,
  kind: Kind<T>,
  name: string,
  owner: object,
  before: T,
) => {
  const previous = map.get(name);
  const after = kind.read(element, name);
  const unchanged = previous && previous.latest === kind.serialize(before);
  const values = unchanged ? previous.values : new Map<object, T>();
  values.delete(owner);
  values.set(owner, after);
  map.set(name, { original: unchanged ? previous.original : before, latest: kind.serialize(after), values });
};

/**
 * Removes the values of released owners. While other owners hold the value, the value of the one that wrote last
 * replaces it if a released owner wrote last. Once none does, the original is restored. Either way, unless it was
 * changed since the latest write. A value that a released owner wrote last and keeps stays, and the keeper holds it
 * with its original instead, so that the original is restored if the keeper is released before rewriting it.
 */
const release = <T>(
  element: HTMLElement,
  map: Map<string, Write<T>>,
  kind: Kind<T>,
  decide: (owner: object, name: string, write: Write<T>) => Release,
  keeper?: object,
) => {
  map.forEach((write, name) => {
    const owners = [...write.values.keys()];
    const decisions = owners.map(owner => decide(owner, name, write));
    if (!decisions.some(Boolean)) {
      return;
    }
    const lastValue = [...write.values.values()].pop()!;
    owners.forEach((owner, index) => decisions[index] && write.values.delete(owner));
    const unchanged = kind.serialize(kind.read(element, name)) === write.latest;
    const last = decisions[decisions.length - 1];
    if (unchanged && last === 'keep' && keeper) {
      write.values.delete(keeper);
      write.values.set(keeper, lastValue);
    }
    if (write.values.size) {
      if (unchanged && last === 'release') {
        const value = [...write.values.values()].pop()!;
        write.latest = kind.serialize(value);
        kind.apply(element, name, value);
      }
    } else {
      map.delete(name);
      if (unchanged) {
        kind.apply(element, name, write.original);
      }
    }
  });
};

/** Releases what the owners that `decide` accepts wrote to the element, the keeper holds what they keep */
const releaseOwners = (
  element: HTMLElement,
  writes: ElementWrites,
  decide: (owner: object, name: string) => Release,
  keeper?: object,
) => {
  release(element, writes.styles, STYLE, decide, keeper);
  release(element, writes.attributes, ATTRIBUTE, decide, keeper);
};

export interface ElementWriter {
  /** Sets an inline style, an empty value removes it */
  setStyle(property: string, value?: string): void;
  /** Sets an inline style unless the element has a declaration of it that positioning didn't write */
  setDefaultStyle(property: string, value: string): void;
  /** Sets an attribute, `null` removes it */
  setAttribute(name: string, value: string | null): void;
  /**
   * Releases what stopped writers of the element (e.g. of a replaced position manager) wrote: what another owner
   * (e.g. another position manager of the element, or a hook that positions it with CSS) wrote last is kept or
   * restored, otherwise what the element had before, unless it was changed since. Keeps the styles and attributes that
   * this writer is going to rewrite, a `[name, value]` entry keeps the one only while a previous writer last wrote that
   * value to it. This writer holds what it keeps until it rewrites it, so that it is released with this writer.
   */
  releasePrevious(keep?: (string | [name: string, value: string])[]): void;
  /** Stops this writer from writing (e.g. the in-flight update of a disposed position manager) */
  stop(): void;
}

/**
 * Writes inline styles and attributes to an element, and records them so that `releasePositioningContainer()` can
 * restore what the element had before. Once the element is released for the claimant of the writer (e.g. the hook that
 * created its position manager), the writer doesn't write anymore.
 */
export function createElementWriter(element: HTMLElement, claimant?: object): ElementWriter {
  const writes = getWrites(element);
  let stopped = false;

  const writer: ElementWriter = {
    setStyle(property, value = '') {
      if (!stopped) {
        writeContainerStyles(element, writer, [property], () => element.style.setProperty(property, value));
      }
    },
    setDefaultStyle(property, value) {
      const current = STYLE.serialize(readDeclaration(element.style, property));
      if (!current || current === writes.styles.get(property)?.latest) {
        writer.setStyle(property, value);
      }
    },
    setAttribute(name, value) {
      if (!stopped) {
        writeContainerAttribute(element, writer, name, value);
      }
    },
    releasePrevious(keep = []) {
      if (stopped) {
        return;
      }
      releaseOwners(
        element,
        writes,
        (owner, name) => {
          if (!stoppedWriters.has(owner)) {
            return false;
          }
          const latest = writes.styles.get(name)?.latest ?? writes.attributes.get(name)?.latest;
          return keep.some(entry =>
            typeof entry === 'string'
              ? entry === name
              : entry[0] === name &&
                (latest === serialize([entry[1], '']) || (writes.attributes.has(name) && latest === entry[1])),
          )
            ? 'keep'
            : 'release';
        },
        writer,
      );
      writes.writers.forEach((_, previous) => stoppedWriters.has(previous) && writes.writers.delete(previous));
    },
    stop() {
      stopped = true;
      stoppedWriters.add(writer);
    },
  };
  writes.writers.set(writer, claimant);
  return writer;
}

/**
 * Writes inline styles of an owner (e.g. a hook that positions the element with CSS anchor positioning), and records
 * the declarations of the properties (of their longhands for shorthands) after the write, so that
 * `releaseContainerWrites()` can undo it. The owner holds the properties even if the write doesn't change them.
 *
 * @internal
 */
export function writeContainerStyles(
  element: HTMLElement,
  owner: object,
  properties: string[],
  write: () => void,
): void {
  const writes = getWrites(element);
  const longhands = [...new Set(properties.flatMap(property => getLonghands(element, property)))];
  const before = longhands.map(name => readDeclaration(element.style, name));
  write();
  longhands.forEach((name, index) => record(element, writes.styles, STYLE, name, owner, before[index]));
}

/**
 * Sets an attribute for an owner, `null` removes it, and records the write so that `releaseContainerWrites()` can
 * undo it.
 *
 * @internal
 */
export function writeContainerAttribute(element: HTMLElement, owner: object, name: string, value: string | null): void {
  const writes = getWrites(element);
  const before = element.getAttribute(name);
  if (before !== value) {
    ATTRIBUTE.apply(element, name, value);
  }
  record(element, writes.attributes, ATTRIBUTE, name, owner, before);
}

/**
 * Releases the inline styles and attributes that the owner wrote to the element, or only the one with the name. While
 * other owners (e.g. other hooks or position managers that position the same element) hold one, the value of the one
 * that wrote last is restored, otherwise the value before the first write. Either way, unless it was changed since.
 *
 * @internal
 */
export function releaseContainerWrites(element: HTMLElement, owner: object, name?: string): void {
  const writes = writesByElement.get(element);
  if (writes) {
    releaseOwners(
      element,
      writes,
      (holder, held) => holder === owner && (name === undefined || name === held) && 'release',
    );
  }
}

/**
 * Restores the inline styles and attributes that the writers of the claimant (all the writers without one) wrote to
 * the element, unless they were changed since or another owner (e.g. another position manager or a hook that positions
 * it with CSS) holds them, and stops these writers (e.g. of in-flight position updates) from writing. The position
 * managers created later write to it again.
 */
export function releasePositioningContainer(element: HTMLElement, claimant?: object): void {
  const writes = writesByElement.get(element);
  if (!writes) {
    return;
  }
  const released = new Set<object>();
  writes.writers.forEach((owner, writer) => {
    if (claimant === undefined || owner === claimant) {
      writer.stop();
      released.add(writer);
      writes.writers.delete(writer);
    }
  });
  releaseOwners(element, writes, owner => released.has(owner) && 'release');
}

/**
 * Claims the element for the position managers of the claimant (see `usePositioning()`) until the returned function is
 * called. Then what their writers wrote to it is restored, unless it was changed since, and these writers (e.g. of
 * in-flight position updates) stop writing. What other position managers of the element position is kept.
 *
 * @internal
 */
export function claimPositioningContainer(element: HTMLElement, claimant: object): () => void {
  let released = false;
  return () => {
    if (!released) {
      released = true;
      releasePositioningContainer(element, claimant);
    }
  };
}

/** The owners that hold a value of the element, for tests */
export const getContainerOwners = (element: HTMLElement): Set<object> => {
  const owners = new Set<object>();
  const writes = writesByElement.get(element);
  writes?.styles.forEach(write => write.values.forEach((_, owner) => owners.add(owner)));
  writes?.attributes.forEach(write => write.values.forEach((_, owner) => owners.add(owner)));
  return owners;
};
