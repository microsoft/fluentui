'use client';

import * as React from 'react';
import type { ForwardRefComponent, JSXElement } from '@fluentui/react-utilities';
import { useIsomorphicLayoutEffect, useMergedRefs } from '@fluentui/react-utilities';

import { renderDialogSurface, useDialogContext, useDialogSurface } from '../../Dialog';
import type { DialogSurfaceProps, DialogSurfaceState } from '../../Dialog';
import { composeComponent } from '../../../utils/composeComponent';
import { DrawerTypeProvider, useTitleIdRegistry, type DrawerTypeContextValue } from '../drawerTypeContext';

type OverlayDrawerSurfaceState = DialogSurfaceState & {
  drawerTypeContextValue: DrawerTypeContextValue;
};

const useOverlayDrawerSurface = (
  props: DialogSurfaceProps,
  ref: React.Ref<HTMLDialogElement>,
): OverlayDrawerSurfaceState => {
  const { dialogTitleId } = useDialogContext();
  // Uses the final props, so a label passed to the OverlayDrawer and one set by a root slot render function are both
  // respected. An empty or `undefined` `aria-label`/`aria-labelledby` is not a consumer label (matching DialogSurface).
  const { 'aria-labelledby': consumerLabelledBy, ...surfaceProps } = props;
  const hasConsumerLabel = Boolean(surfaceProps['aria-label'] || consumerLabelledBy);

  // Explicit heading ids of the mounted DrawerHeaderTitles, the latest registration names the surface.
  const { titleId, registerTitleId, getLatestTitleId } = useTitleIdRegistry();
  const drawerTypeContextValue = React.useMemo<DrawerTypeContextValue>(
    () => ({ type: 'overlay', dialogTitleId, registerTitleId }),
    [dialogTitleId, registerTitleId],
  );

  const surfaceRef = React.useRef<HTMLDialogElement>(null);
  const mergedRef = useMergedRefs(ref, surfaceRef);
  // The `aria-labelledby` React committed, while the surface is temporarily labelled for being shown.
  const committedLabelledByRef = React.useRef<{ value: string | null } | undefined>(undefined);

  // DrawerHeaderTitles register in their layout effects, which run after this render, so `titleId` only catches up in
  // the next render. This effect is declared before `useDialogSurface`: it runs after the layout effects of the
  // DrawerHeaderTitles and before the surface is shown, which moves focus into it. It labels the surface as the next
  // render will, so the surface is never shown labelled by a missing or stale id.
  useIsomorphicLayoutEffect(() => {
    const surface = surfaceRef.current;
    if (!surface || hasConsumerLabel) {
      return;
    }

    // A slot render function of the native `<dialog>` may label it itself, React's committed label is then kept.
    const renderedLabelledBy = titleId ?? (dialogTitleId || undefined);
    if (
      surface.getAttribute('aria-label') ||
      (surface.getAttribute('aria-labelledby') ?? undefined) !== renderedLabelledBy
    ) {
      return;
    }

    const nextLabelledBy = getLatestTitleId() ?? (dialogTitleId || undefined);
    if (nextLabelledBy === renderedLabelledBy) {
      return;
    }

    committedLabelledByRef.current = { value: surface.getAttribute('aria-labelledby') };
    if (nextLabelledBy === undefined) {
      surface.removeAttribute('aria-labelledby');
    } else {
      surface.setAttribute('aria-labelledby', nextLabelledBy);
    }
  });

  const labelledBy = (hasConsumerLabel ? consumerLabelledBy : titleId) || undefined;
  const state = useDialogSurface(
    {
      ...surfaceProps,
      ...(labelledBy !== undefined && { 'aria-labelledby': labelledBy }),
    },
    mergedRef,
  );

  // Declared after `useDialogSurface`, so it runs once the surface is shown: it restores the label React committed,
  // which React updates itself in the next render. React only writes changed props, so a label kept by the DOM would
  // otherwise outlive the render, e.g. replace the label a native `<dialog>` render function sets to the same id.
  useIsomorphicLayoutEffect(() => {
    const surface = surfaceRef.current;
    const committedLabelledBy = committedLabelledByRef.current;
    committedLabelledByRef.current = undefined;
    if (!surface || !committedLabelledBy) {
      return;
    }

    if (committedLabelledBy.value === null) {
      surface.removeAttribute('aria-labelledby');
    } else {
      surface.setAttribute('aria-labelledby', committedLabelledBy.value);
    }
  });

  return { ...state, drawerTypeContextValue };
};

const renderOverlayDrawerSurface = (state: OverlayDrawerSurfaceState): JSXElement => (
  <DrawerTypeProvider value={state.drawerTypeContextValue}>{renderDialogSurface(state)}</DrawerTypeProvider>
);

/**
 * The DialogSurface of an OverlayDrawer, inside the Dialog it owns. It names the surface with the explicit heading id
 * of a DrawerHeaderTitle before showing it.
 *
 * @internal
 */
export const OverlayDrawerSurface: ForwardRefComponent<DialogSurfaceProps> = /*#__PURE__*/ composeComponent(
  'OverlayDrawerSurface',
  useOverlayDrawerSurface,
  renderOverlayDrawerSurface,
);
