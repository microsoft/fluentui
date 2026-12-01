import { releaseContainerWrites, writeContainerAttribute } from '@fluentui/react-positioning';

/**
 * Sets an attribute for the owner, `null` removes it. The writes of all owners of the container (e.g. other hooks and
 * the position managers of `@fluentui/react-positioning` that position it) are recorded together, so that
 * `restoreAttribute()` restores what another one wrote last, or what the container had before, never what this one
 * wrote.
 */
export function writeAttribute(
  element: HTMLElement,
  name: string,
  value: string | null,
  owner: object = element,
): void {
  writeContainerAttribute(element, owner, name, value);
}

/**
 * Releases the attribute that the owner wrote. While other owners hold it, the value of the one that wrote last replaces
 * the value of the owner. Once none does, the value before the first write is restored. Either way, unless it was
 * changed since the latest write.
 */
export function restoreAttribute(element: HTMLElement, name: string, owner: object = element): void {
  releaseContainerWrites(element, owner, name);
}
