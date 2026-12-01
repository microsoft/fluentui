import { releaseContainerWrites, writeContainerStyles } from '@fluentui/react-positioning';

/**
 * Writes inline styles of the owner. The declarations of the properties (of their longhands for shorthands) are
 * recorded together with the writes of all owners of the container (e.g. other hooks and the position managers of
 * `@fluentui/react-positioning` that position it), so that `restoreStyles()` restores what another one wrote last, or
 * what the container had before, never what this one wrote.
 */
export function writeStyles(element: HTMLElement, properties: string[], owner: object, write: () => void): void {
  writeContainerStyles(element, owner, properties, write);
}

/**
 * Releases the inline styles that the owner wrote. While other owners hold a declaration, the one of the owner that
 * wrote last replaces it. Once none does, the declaration before the first write is restored. Either way, unless it was
 * changed since the latest write.
 */
export function restoreStyles(element: HTMLElement, owner: object): void {
  releaseContainerWrites(element, owner);
}
