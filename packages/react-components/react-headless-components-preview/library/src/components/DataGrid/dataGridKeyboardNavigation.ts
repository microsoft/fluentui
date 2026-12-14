import type * as React from 'react';
import { isHTMLElement } from '@fluentui/react-utilities';

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const XLINK_NAMESPACE = 'http://www.w3.org/1999/xlink';
const GRID_SELECTOR = '[role="grid"], [role="treegrid"]';
const ROW_SELECTOR = '[role="row"]';
const CELL_SELECTOR = '[role="gridcell"], [role="columnheader"], [role="rowheader"], [role="cell"]';
// The radio button of a selection cell, which keeps the grid navigation, unlike the radio groups that authors render in
// the cells
const SELECTION_RADIO_SELECTOR = '[data-selection-type] > input[type="radio"]';
// The controls from which `Home` and `End` move to the edges of the row: the sort button of a sortable header cell,
// which is always its first child and has no role when it is a native button, the indicator of a selection cell, and
// action buttons, which have no use for these keys. Other widgets, such as sliders, keep them, including native buttons
// whose role is overridden, such as the trigger of a dropdown or a tab.
const ROW_EDGE_CONTROL_SELECTOR = [
  '[role="columnheader"][data-sortable] > :first-child',
  '[data-selection-type] > input[type="checkbox"]',
  SELECTION_RADIO_SELECTOR,
  'button:not([role])',
  'input[type="button"]:not([role])',
  'input[type="submit"]:not([role])',
  'input[type="reset"]:not([role])',
  '[role="button"]',
].join(',');
// Most natively focusable elements report a non-negative `tabIndex`, which jsdom does not implement for all of them
const NATIVELY_FOCUSABLE_SELECTOR = [
  'a[href]',
  'button',
  'input',
  'select',
  'textarea',
  'summary',
  'iframe',
  'audio[controls]',
  'video[controls]',
].join(',');
// The attribute in which the focusgroup polyfill keeps the `tabindex` of the author when it sets the `tabindex` of an
// item, `none` when there is none
const POLYFILL_AUTHOR_TABINDEX_ATTRIBUTE = 'data-fg-ati';
// Media players with controls use the arrow keys to seek and to change the volume
const MEDIA_CONTROLS_SELECTOR = 'audio[controls], video[controls]';
const TEXT_ENTRY_SELECTOR = [
  'input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="reset"])',
  'textarea',
  'select',
  '[contenteditable=""]',
  '[contenteditable="true"]',
].join(',');

/**
 * The image that uses the map of an image map area, whose name is matched case-sensitively.
 */
const getMappedImage = (area: HTMLElement): HTMLElement | undefined => {
  const name = area.closest('map')?.getAttribute('name');
  const root = area.getRootNode() as Document | ShadowRoot;
  return name
    ? Array.from(root.querySelectorAll<HTMLElement>('img[usemap]')).find(
        image => image.getAttribute('usemap') === `#${name}`,
      )
    : undefined;
};

/**
 * Whether the element is rendered: neither it nor one of its ancestors has `display: none`, and it is not
 * `visibility: hidden`.
 */
const isRendered = (element: HTMLElement): boolean => {
  // Image map areas have no box of their own, so they are rendered with their image
  if (element.tagName === 'AREA') {
    const image = getMappedImage(element);
    return !!image && isRendered(image);
  }

  if (typeof element.checkVisibility === 'function') {
    return element.checkVisibility({ visibilityProperty: true });
  }

  const view = element.ownerDocument.defaultView;
  if (!view) {
    return true;
  }

  for (let current: HTMLElement | null = element; current; current = current.parentElement) {
    if (view.getComputedStyle(current).display === 'none') {
      return false;
    }
  }

  return view.getComputedStyle(element).visibility !== 'hidden';
};

const isFocusable = (element: HTMLElement): boolean =>
  !(
    // Controls in a disabled fieldset are disabled without the attribute
    (
      element.hasAttribute('disabled') ||
      element.matches(':disabled') ||
      // Through the flat tree, so that an element assigned to a slot in a hidden or inert subtree is not focusable
      getClosestInFlatTree(element, '[hidden], [inert]') ||
      (isHTMLElement(element, { constructorName: 'HTMLInputElement' }) && element.type === 'hidden')
    )
  ) && isRendered(element);

const isEditable = (element: HTMLElement): boolean => element.isContentEditable || element.matches(TEXT_ENTRY_SELECTOR);

/**
 * Whether the element is a native radio button that the author renders in a cell, rather than the selection indicator,
 * whose group has another radio button, with the same name and form owner in the same tree, that the arrow keys
 * natively move to.
 */
const isInNativeRadioGroup = (element: HTMLElement): boolean => {
  if (
    !isHTMLElement(element, { constructorName: 'HTMLInputElement' }) ||
    element.type !== 'radio' ||
    !element.name ||
    element.matches(SELECTION_RADIO_SELECTOR)
  ) {
    return false;
  }

  const root = element.getRootNode() as Document | ShadowRoot;
  return Array.from(root.querySelectorAll<HTMLInputElement>('input[type="radio"]')).some(
    radio => radio !== element && radio.name === element.name && radio.form === element.form,
  );
};

/**
 * Whether the element is an editing host, which is focusable without a `tabindex`. Any `contenteditable` value other
 * than `false`, such as `plaintext-only` in any case, makes an editing host. Its editable descendants are not.
 */
const isEditingHost = (element: HTMLElement): boolean => {
  const value = element.getAttribute('contenteditable');
  if (value === null || element.parentElement?.isContentEditable) {
    return false;
  }

  // jsdom does not implement `isContentEditable`
  return typeof element.isContentEditable === 'boolean'
    ? element.isContentEditable
    : ['', 'true', 'plaintext-only'].includes(value.toLowerCase());
};

/**
 * Whether the author gave the element a `tabindex`, rather than the focusgroup polyfill, which also gives one to editable
 * descendants of editing hosts.
 */
const hasAuthorTabIndex = (element: HTMLElement): boolean => {
  const authorTabIndex = element.getAttribute(POLYFILL_AUTHOR_TABINDEX_ATTRIBUTE);
  return authorTabIndex === null ? element.hasAttribute('tabindex') : authorTabIndex !== 'none';
};

/**
 * Whether the author takes the element out of the sequential focus order with a negative `tabindex`. The focusgroup
 * polyfill keeps the `tabindex` of the author in the `data-fg-ati` attribute of the elements that it decorates.
 */
const hasNegativeAuthorTabIndex = (element: HTMLElement): boolean => {
  const authorTabIndex = element.getAttribute(POLYFILL_AUTHOR_TABINDEX_ATTRIBUTE);
  return authorTabIndex === null
    ? element.hasAttribute('tabindex') && element.tabIndex < 0
    : authorTabIndex !== 'none' && parseInt(authorTabIndex, 10) < 0;
};

/**
 * Whether the element is a tab stop of its own: it has a `tabindex` from the author or is an editing host.
 */
const isOwnTabStop = (element: HTMLElement): boolean => hasAuthorTabIndex(element) || isEditingHost(element);

/**
 * Whether the element is in the sequential focus order by its `tabIndex`. Browsers such as Chrome report a `tabIndex`
 * of `0` for links without an `href`, which are not focusable unless the author gives them a `tabindex`.
 */
const hasSequentialTabIndex = (element: HTMLElement): boolean =>
  element.tabIndex >= 0 &&
  (element.hasAttribute('tabindex') ||
    !/^(a|area)$/i.test(element.tagName) ||
    element.hasAttribute('href') ||
    // SVG links may use the legacy `xlink:href`
    element.hasAttributeNS(XLINK_NAMESPACE, 'href'));

/**
 * Gets the children of the element in the flat tree that browsers render: the children of an open shadow root
 * instead of those of its host, and the nodes assigned to a slot, which replace its fallback content whenever there
 * are any, even only text.
 */
const ELEMENT_NODE = 1;
const DOCUMENT_FRAGMENT_NODE = 11;

/**
 * Whether the element may receive focus like an HTML element: SVG elements, such as SVG links, also can. The checks of
 * focusability only use the members that both share, or guard those that only HTML elements have.
 */
const isFocusCapable = (element: Element): element is HTMLElement =>
  isHTMLElement(element) ||
  (element.namespaceURI === SVG_NAMESPACE && typeof (element as SVGElement).focus === 'function');

const getFlatTreeChildren = (element: Element): Element[] => {
  if (element.shadowRoot) {
    return Array.from(element.shadowRoot.children);
  }

  if (element.tagName === 'SLOT') {
    return (element as HTMLSlotElement)
      .assignedNodes({ flatten: true })
      .filter((node): node is Element => node.nodeType === ELEMENT_NODE);
  }

  return Array.from(element.children);
};

/**
 * Gets the parent of the element in the flat tree: the slot it is assigned to, or the host of the shadow root that
 * contains it.
 */
const getFlatTreeParent = (element: Element): Element | null => {
  if (element.assignedSlot) {
    return element.assignedSlot;
  }

  const parent = element.parentNode;
  if (parent?.nodeType === DOCUMENT_FRAGMENT_NODE) {
    // A shadow root bridges to its host, other fragments have no parent
    return (parent as ShadowRoot).host ?? null;
  }

  return parent?.nodeType === ELEMENT_NODE ? (parent as Element) : null;
};

/**
 * Gets the descendants of the element in the order of the flat tree that browsers render, visiting each once.
 */
const getFlatTreeDescendants = (root: Element): HTMLElement[] => {
  const descendants: HTMLElement[] = [];
  const visited = new Set<Element>([root]);
  const stack = getFlatTreeChildren(root).reverse();
  while (stack.length > 0) {
    const element = stack.pop()!;
    if (visited.has(element)) {
      continue;
    }

    visited.add(element);
    if (isFocusCapable(element)) {
      descendants.push(element);
    }

    stack.push(...getFlatTreeChildren(element).reverse());
  }

  return descendants;
};

/**
 * Whether the browser implements the `focusgroup` attribute, which makes the focusgroup polyfill a no-op.
 */
const supportsNativeFocusgroup = (element: HTMLElement): boolean => 'focusgroup' in element || 'focusGroup' in element;

/**
 * The behavior tokens that make a native focusgroup, in which the browser looks for the first one in the value.
 */
const NATIVE_FOCUSGROUP_BEHAVIORS = ['toolbar', 'tablist', 'radiogroup', 'listbox', 'menu', 'menubar', 'feed', 'grid'];

/**
 * The behavior tokens that every native focusgroup implementation supports. Chromium only supports `feed` and `grid`
 * with a later version of the feature, which its `focusGroup` token list reports.
 */
const BASELINE_FOCUSGROUP_BEHAVIORS = ['toolbar', 'tablist', 'radiogroup', 'listbox', 'menu', 'menubar'];

/**
 * Gets the `focusGroup` token list of the element, through which the browser reports the tokens that it supports.
 */
const getFocusgroupTokenList = (element: Element): DOMTokenList | undefined => {
  const TokenList = element.ownerDocument.defaultView?.DOMTokenList;
  const tokenList = 'focusGroup' in element ? element.focusGroup : undefined;
  return TokenList && tokenList instanceof TokenList ? tokenList : undefined;
};

/**
 * Whether the browser supports the behavior token, as its `focusGroup` token list reports, or else whether it is one
 * that every implementation supports.
 */
const isSupportedFocusgroupBehavior = (tokenList: DOMTokenList | undefined, token: string): boolean => {
  if (tokenList) {
    try {
      return tokenList.supports(token);
    } catch {
      // A token list without supported tokens throws
    }
  }

  return BASELINE_FOCUSGROUP_BEHAVIORS.includes(token);
};

/**
 * Parses the `focusgroup` attribute of the element like the implementation that the grid uses. The browser lowercases
 * its ASCII letters and splits it at ASCII whitespace: a `none` token opts the element and its subtree out, and the
 * first behavior token that it supports makes a focusgroup, so other values, including an empty one, make nothing.
 * Like Chromium, an unsupported `feed` token is skipped for the next behavior token, while an unsupported `grid` token
 * makes nothing. The polyfill takes every element with the attribute as a focusgroup, and opts out those whose value
 * contains `none`.
 */
const getFocusgroupKind = (element: Element, native: boolean): 'focusgroup' | 'optOut' | undefined => {
  const value = element.getAttribute('focusgroup');
  if (value === null) {
    return undefined;
  }

  if (!native) {
    return value.includes('none') ? 'optOut' : 'focusgroup';
  }

  const tokens = value.replace(/[A-Z]+/g, letters => letters.toLowerCase()).split(/[\t\n\f\r ]+/);
  if (tokens.includes('none')) {
    return 'optOut';
  }

  const tokenList = getFocusgroupTokenList(element);
  for (const token of tokens) {
    if (NATIVE_FOCUSGROUP_BEHAVIORS.includes(token)) {
      if (isSupportedFocusgroupBehavior(tokenList, token)) {
        return 'focusgroup';
      }

      if (token !== 'feed') {
        return undefined;
      }
    }
  }

  return undefined;
};

/**
 * Gets the closest element in the flat tree, starting with the element itself, that matches the selector.
 */
const getClosestInFlatTree = (element: Element, selector: string): HTMLElement | null => {
  for (let current: Element | null = element; current; current = getFlatTreeParent(current)) {
    if (current.matches(selector)) {
      return isHTMLElement(current) ? current : null;
    }
  }

  return null;
};

/**
 * The event target as an element that may receive focus, such as an HTML element or an SVG link, or `null`.
 */
const asFocusCapable = (target: EventTarget | null | undefined): HTMLElement | null =>
  !!target && (target as Node).nodeType === ELEMENT_NODE && isFocusCapable(target as Element)
    ? (target as HTMLElement)
    : null;

/**
 * Gets the element where a keyboard event originates: the focused element in an open shadow root rather than its
 * host, which is the target of the event outside of the shadow root. Closed shadow roots keep their host.
 */
export const getKeyboardEventOrigin = (event: React.KeyboardEvent<HTMLElement>): EventTarget | null => {
  const origin = event.nativeEvent.composedPath?.()[0];
  return asFocusCapable(origin) ?? event.target;
};

const isScrollable = (overflow: string): boolean => /^(auto|scroll|overlay)$/.test(overflow);

/**
 * Whether the element overflows on a scrollable axis, so it is a scroll container that browsers such as Chrome since
 * version 132 make keyboard focusable without a `tabindex` when no descendant is focusable.
 */
const isOverflowingScroller = (element: HTMLElement): boolean => {
  if (element.scrollHeight <= element.clientHeight && element.scrollWidth <= element.clientWidth) {
    return false;
  }

  const style = element.ownerDocument.defaultView?.getComputedStyle(element);
  return (
    !!style &&
    ((isScrollable(style.overflowY) && element.scrollHeight > element.clientHeight) ||
      (isScrollable(style.overflowX) && element.scrollWidth > element.clientWidth))
  );
};

type FocusCandidateCheck = {
  /** Whether the element may receive focus: the author or the browser makes it focusable, and it is rendered and enabled. */
  isCandidate: (element: HTMLElement) => boolean;
  /** Whether the element is a scroll container that the browser makes focusable without a `tabindex`. */
  isImplicitScroller: (element: HTMLElement) => boolean;
};

/**
 * Creates the checks of whether elements may receive focus. Whether a scroll container is focusable depends on its
 * descendants, so the results are kept to check each element at most once, without walking the subtrees of nested
 * scroll containers again.
 */
const createFocusCandidateCheck = (): FocusCandidateCheck => {
  const candidates = new Map<Element, boolean>();
  const containers = new Map<Element, boolean>();
  const scrollers = new Map<Element, boolean>();

  /**
   * Whether a descendant in the flat tree, including those in open shadow roots, is keyboard focusable, which keeps
   * the browser from making a scroll container focusable. Descendants that the author takes out of the sequential
   * focus order can still receive focus, but do not count.
   */
  const containsKeyboardFocusable = (element: Element): boolean => {
    let result = containers.get(element);
    if (result === undefined) {
      result = getFlatTreeChildren(element).some(
        child =>
          (isFocusCapable(child) && !hasNegativeAuthorTabIndex(child) && isCandidate(child)) ||
          containsKeyboardFocusable(child),
      );
      containers.set(element, result);
    }

    return result;
  };

  const isImplicitScroller = (element: HTMLElement): boolean => {
    let result = scrollers.get(element);
    if (result === undefined) {
      result = isOverflowingScroller(element) && !containsKeyboardFocusable(element);
      scrollers.set(element, result);
    }

    return result;
  };

  /**
   * Whether the browser makes the element focusable without a `tabindex` from the author. The focusgroup polyfill
   * gives a `tabindex` to natively focusable elements and to the editable descendants of editing hosts, which are not.
   */
  const isNativelyFocusable = (element: HTMLElement): boolean => {
    if (element.hasAttribute(POLYFILL_AUTHOR_TABINDEX_ATTRIBUTE)) {
      return !element.isContentEditable || isEditingHost(element);
    }

    return (
      !element.hasAttribute('tabindex') &&
      (hasSequentialTabIndex(element) ||
        element.matches(NATIVELY_FOCUSABLE_SELECTOR) ||
        isEditingHost(element) ||
        isImplicitScroller(element))
    );
  };

  function isCandidate(element: HTMLElement): boolean {
    let result = candidates.get(element);
    if (result === undefined) {
      result = (hasAuthorTabIndex(element) || isNativelyFocusable(element)) && isFocusable(element);
      candidates.set(element, result);
    }

    return result;
  }

  return { isCandidate, isImplicitScroller };
};

/**
 * Focuses the element and reports whether it received focus. The active element is read from the root of the element,
 * because in a shadow root the active element of the document is the shadow host.
 */
const focusElement = (element: HTMLElement): boolean => {
  element.focus();
  return (element.getRootNode() as Document | ShadowRoot).activeElement === element;
};

/**
 * Whether the element hosts an open shadow root that delegates focus, so that focusing it focuses an element in its
 * shadow root instead, which may not belong to the grid. Those elements follow it in the order of the flat tree.
 */
const delegatesFocus = (element: HTMLElement): boolean => !!element.shadowRoot?.delegatesFocus;

/**
 * Whether the focusgroup of the grid owns the element, so it navigates from and to it: the closest focusgroup ancestor
 * of the element in the flat tree is the grid, so that a focusgroup in a shadow root owns the elements slotted into it,
 * and neither the element nor an ancestor before the grid opts out. The owner of a nested focusgroup belongs to the
 * grid unless it opts out, but its descendants belong to the nested focusgroup.
 */
const isOwnedByGrid = (element: HTMLElement, grid: HTMLElement): boolean => {
  const native = supportsNativeFocusgroup(grid);
  if (getFocusgroupKind(element, native) === 'optOut') {
    return false;
  }

  for (let current = getFlatTreeParent(element); current; current = getFlatTreeParent(current)) {
    const kind = getFocusgroupKind(current, native);
    if (kind) {
      return kind === 'focusgroup' && current === grid;
    }
  }

  return false;
};

/**
 * Whether focusing the element keeps the focus on an element that the focusgroup of the grid owns, so that the keys of
 * the cell focus mode move to it. Shadow hosts that delegate focus are skipped for the elements of their shadow roots.
 */
const isOwnedDestination = (element: HTMLElement, grid: HTMLElement): boolean =>
  !delegatesFocus(element) && isOwnedByGrid(element, grid);

/**
 * Whether the focusgroup polyfill sets up the focusgroup of the grid, marking its items with `data-fg-item`. Without
 * it, the browser implements the focusgroup.
 */
const isPolyfilled = (grid: HTMLElement): boolean =>
  // Like the polyfill, which does not set up focusgroups where the browser supports them
  !supportsNativeFocusgroup(grid) &&
  // The polyfill also marks the items in open shadow roots, which a query of the grid does not reach
  (!!grid.querySelector('[data-fg-item]') ||
    getFlatTreeDescendants(grid).some(element => element.hasAttribute('data-fg-item')));

/**
 * Whether the element is an item of the focusgroup of the grid, that is, an element it owns in the sequential focus
 * order. With the polyfill, these are the elements it marks, which exclude some focusable elements, such as links
 * without an `href` even with a `tabindex`. Without it, editing hosts and scroll containers that the browser makes
 * focusable are in the sequential focus order without a `tabindex` even though their `tabIndex` is `-1`. Shadow hosts
 * that delegate focus are not items, like with native focusgroup support, but the elements of their shadow roots are.
 */
const isFocusgroupItem = (
  element: HTMLElement,
  grid: HTMLElement,
  polyfilled: boolean,
  check: FocusCandidateCheck,
): boolean =>
  isOwnedDestination(element, grid) &&
  isFocusable(element) &&
  (polyfilled
    ? element.hasAttribute('data-fg-item')
    : hasSequentialTabIndex(element) ||
      (!element.hasAttribute('tabindex') &&
        ((element.isContentEditable && !element.parentElement?.isContentEditable) ||
          check.isImplicitScroller(element))));

/**
 * The focusable elements inside a container, without the content of grids nested in it. The root of a nested grid
 * belongs to the outer grid.
 */
const getFocusableElements = (container: HTMLElement): HTMLElement[] => {
  const containerGrid = getClosestInFlatTree(container, GRID_SELECTOR);
  const { isCandidate: isFocusCandidate } = createFocusCandidateCheck();
  // Any element may be natively focusable, such as a scroll container, and focusing it reports whether it is. The
  // elements are in the order of the flat tree, like the focusgroup.
  return getFlatTreeDescendants(container).filter(element => {
    const parent = getFlatTreeParent(element);
    return !!parent && getClosestInFlatTree(parent, GRID_SELECTOR) === containerGrid && isFocusCandidate(element);
  });
};

/**
 * Gets the descendants of the container in the order of the flat tree that match the selector and whose closest
 * ancestor in the flat tree that matches the owner selector is the container, so that rows and cells rendered through
 * slots are in the order in which they are rendered, without those of nested grids and rows.
 */
const getOwnedInFlatTree = (container: HTMLElement, selector: string, ownerSelector: string): HTMLElement[] =>
  getFlatTreeDescendants(container).filter(element => {
    const parent = getFlatTreeParent(element);
    return element.matches(selector) && !!parent && getClosestInFlatTree(parent, ownerSelector) === container;
  });

const getRows = (grid: HTMLElement): HTMLElement[] => getOwnedInFlatTree(grid, ROW_SELECTOR, GRID_SELECTOR);

const getCells = (row: HTMLElement): HTMLElement[] => getOwnedInFlatTree(row, CELL_SELECTOR, ROW_SELECTOR);

/**
 * The focusable elements of a row in DOM order, starting with the row itself when it is focusable, as in the row focus
 * mode.
 */
const getRowFocusables = (row: HTMLElement): HTMLElement[] => [
  ...(isOwnTabStop(row) && isFocusable(row) ? [row] : []),
  ...getFocusableElements(row),
];

/**
 * The elements to try to focus for a cell: the cell itself when it is focusable, or else its focusable children. Like
 * the focusgroup, only the elements that the grid owns count, without the items of nested focusgroups and the elements
 * that opt out, from which the keys of the cell focus mode would not move on, and without the shadow hosts that would
 * delegate focus to them.
 */
const getCellFocusables = (cell: HTMLElement, grid: HTMLElement): HTMLElement[] =>
  (isOwnTabStop(cell) && isFocusable(cell) && !delegatesFocus(cell) ? [cell] : getFocusableElements(cell)).filter(
    element => isOwnedDestination(element, grid),
  );

/**
 * Focuses the first cell from `from` to `to`, inclusive, that can receive focus: the cell itself, or its first focusable
 * child that the grid owns.
 */
const focusCellInRange = (cells: HTMLElement[], from: number, to: number, grid: HTMLElement): boolean => {
  const step = from <= to ? 1 : -1;
  for (let index = from; index >= 0 && index < cells.length && index !== to + step; index += step) {
    if (getCellFocusables(cells[index], grid).some(focusElement)) {
      return true;
    }
  }

  return false;
};

/**
 * Handles the grid keyboard interactions that the `focusgroup` attribute does not cover, with plain DOM queries:
 *
 * - `ArrowUp` and `ArrowDown` move to the cell in the same column of the previous or next row in the cell focus mode
 * - `Home` and `End` move to the first or last cell of the row in the cell focus mode
 * - `Ctrl+Home` and `Ctrl+End` move to the first or last focusable element of the grid
 *
 * Elements that are not rendered are skipped, and the events of nested grids are left to them. The vertical arrow keys,
 * `Home` and `End` of media players with controls, of the items of nested focusgroups and of elements that opt out of
 * the focusgroup of the grid are left to them, and the keys of the cell focus mode, including `Ctrl+Home` and
 * `Ctrl+End`, only move to elements that the grid owns. `Ctrl+Home` and `Ctrl+End` explicitly move across the whole
 * grid, so they also move from elements that the grid does not own. The focusgroup handles `Home` and `End` itself, so
 * they are handled in the capture phase, and only on cells and rows. The other keys are handled in the bubble phase,
 * after the content of the cells.
 */
export const handleGridNavigationKeyDown = (
  event: React.KeyboardEvent<HTMLElement>,
  options: { cellNavigation: boolean; phase: 'capture' | 'bubble' },
): void => {
  if (event.defaultPrevented || event.altKey || event.metaKey) {
    return;
  }

  const target = asFocusCapable(getKeyboardEventOrigin(event));
  const grid = event.currentTarget;
  if (!target || isEditable(target) || getClosestInFlatTree(target, GRID_SELECTOR) !== grid) {
    return;
  }

  const isEdgeKey = event.key === 'Home' || event.key === 'End';
  const isRowEdgeKey = !event.ctrlKey && isEdgeKey;
  if (options.phase === 'capture' ? !isRowEdgeKey : isRowEdgeKey) {
    return;
  }

  // Other keys are left before the rows are collected
  if (
    event.shiftKey ||
    (event.ctrlKey
      ? !isEdgeKey
      : !options.cellNavigation || (!isEdgeKey && event.key !== 'ArrowUp' && event.key !== 'ArrowDown'))
  ) {
    return;
  }

  if (options.phase === 'capture' && !target.matches(CELL_SELECTOR) && !target.matches(ROW_SELECTOR)) {
    return;
  }

  // Like the horizontal arrow keys, the keys of the cell focus mode are left to the media players with controls, to the
  // native radio groups in the cells, which move between their radio buttons with the arrow keys, to the items of
  // nested focusgroups, such as a vertical toolbar, and to elements that opt out of the focusgroup of the grid, also
  // through an ancestor with `focusgroup="none"`
  if (
    !event.ctrlKey &&
    (target.matches(MEDIA_CONTROLS_SELECTOR) || isInNativeRadioGroup(target) || !isOwnedByGrid(target, grid))
  ) {
    return;
  }

  let handled = false;

  if (event.ctrlKey) {
    // Rows are not filtered by visibility: an owned row may have no box, such as with `display: contents`, while its
    // cells are visible. The focus candidates of the rows are checked instead.
    const rows = getRows(grid);
    const toEnd = event.key === 'End';
    handled = (toEnd ? [...rows].reverse() : rows).some(row => {
      // The rows are the items of the row focus mode, so only the cell focus mode skips the elements of the rows that
      // the grid does not own, from which its keys would not move on
      const focusables = options.cellNavigation
        ? getRowFocusables(row).filter(element => isOwnedDestination(element, grid))
        : getRowFocusables(row);
      return (toEnd ? focusables.reverse() : focusables).some(focusElement);
    });
  } else {
    const currentRow = getClosestInFlatTree(target, ROW_SELECTOR);
    const currentCell = getClosestInFlatTree(target, CELL_SELECTOR);
    const rowParent = currentRow && getFlatTreeParent(currentRow);
    // The rows of the grid are only collected for the vertical keys, so the row is checked to belong to the grid itself
    if (!currentRow || !currentCell || !rowParent || getClosestInFlatTree(rowParent, GRID_SELECTOR) !== grid) {
      return;
    }

    const cells = getCells(currentRow);
    const columnIndex = cells.indexOf(currentCell);
    if (columnIndex === -1) {
      return;
    }

    switch (event.key) {
      case 'ArrowUp':
      case 'ArrowDown': {
        const rows = getRows(grid);
        const rowIndex = rows.indexOf(currentRow);
        const step = event.key === 'ArrowUp' ? -1 : 1;
        // Rows without a focusable cell are skipped. In shorter rows, or when the cell in the column cannot receive
        // focus, the closest cell before it is focused.
        for (let index = rowIndex + step; !handled && index >= 0 && index < rows.length; index += step) {
          const rowCells = getCells(rows[index]);
          handled = focusCellInRange(rowCells, Math.min(columnIndex, rowCells.length - 1), 0, grid);
        }
        break;
      }
      case 'Home':
      case 'End':
        // The keys stay in the row: they move to the first or last cell that can receive focus, but not past the
        // current cell
        focusCellInRange(cells, event.key === 'Home' ? 0 : cells.length - 1, columnIndex, grid);
        handled = true;
        break;
    }
  }

  if (handled) {
    event.preventDefault();
  }
};

/**
 * Prevents the horizontal arrow keys at the edges of a row, so that the focusgroup of the grid does not move to the
 * adjacent row. Without the polyfill, the keys are left to the native radio groups in the cells, but not to the
 * selection indicators.
 */
export const stopAtRowEdge = (event: React.KeyboardEvent<HTMLElement>): void => {
  if (
    event.defaultPrevented ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')
  ) {
    return;
  }

  const target = asFocusCapable(getKeyboardEventOrigin(event));
  const grid = event.currentTarget;
  if (!target || isEditable(target) || target.matches(MEDIA_CONTROLS_SELECTOR) || !isOwnedByGrid(target, grid)) {
    return;
  }

  const row = getClosestInFlatTree(target, ROW_SELECTOR);
  if (!row || getClosestInFlatTree(row, GRID_SELECTOR) !== grid) {
    return;
  }

  // Like the focusgroup, resolve the direction from the focused element, so an RTL item in an LTR grid uses RTL keys
  const isRtl = target.ownerDocument.defaultView?.getComputedStyle(target).direction === 'rtl';
  const forward = (event.key === 'ArrowRight') !== isRtl;
  // Like the focusgroup, move from the focused element even if it is not an item, in the order of the flat tree, which
  // includes the content of open shadow roots and the elements assigned to slots in the order of the slots
  const elements = [row, ...getFlatTreeDescendants(row)];
  const index = elements.indexOf(target);
  if (index === -1) {
    return;
  }

  const polyfilled = isPolyfilled(grid);
  // The browser moves between the radio buttons of a native radio group with the arrow keys, also with native
  // focusgroup support. The polyfill moves from them like from other items, so with it, they still stop at the edges of
  // the row instead of moving to the adjacent row.
  if (!polyfilled && isInNativeRadioGroup(target)) {
    return;
  }

  const check = createFocusCandidateCheck();
  // Any element may be natively focusable, such as the area of an image map
  const hasNextItem = (forward ? elements.slice(index + 1) : elements.slice(0, index)).some(element =>
    isFocusgroupItem(element, grid, polyfilled, check),
  );
  if (!hasNextItem) {
    event.preventDefault();
  }
};

/**
 * `Home` and `End` on the built-in sort button, the selection indicator or an action button in a cell move to the first
 * and last cell of the row, before the focusgroup moves to the first or last item of the whole grid. The cell
 * navigation only handles these keys when the cell itself has focus. Other widgets, editable elements, the items of
 * nested focusgroups, elements that opt out with `focusgroup="none"` and events that a capture handler already handled
 * keep the keys.
 */
export const moveToRowEdgeFromControl = (event: React.KeyboardEvent<HTMLElement>): void => {
  if (
    event.defaultPrevented ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    (event.key !== 'Home' && event.key !== 'End')
  ) {
    return;
  }

  const target = asFocusCapable(getKeyboardEventOrigin(event));
  const grid = event.currentTarget;
  if (!target || !target.matches(ROW_EDGE_CONTROL_SELECTOR) || isEditable(target) || !isOwnedByGrid(target, grid)) {
    return;
  }

  const row = getClosestInFlatTree(target, ROW_SELECTOR);
  if (!row || getClosestInFlatTree(row, GRID_SELECTOR) !== grid) {
    return;
  }

  const cells = getCells(row);
  if (event.key === 'End') {
    cells.reverse();
  }

  const polyfilled = isPolyfilled(grid);
  const check = createFocusCandidateCheck();
  const getCellItems = (cell: HTMLElement): HTMLElement[] =>
    isFocusgroupItem(cell, grid, polyfilled, check)
      ? [cell]
      : getFlatTreeDescendants(cell).filter(element => isFocusgroupItem(element, grid, polyfilled, check));

  if (cells.some(cell => getCellItems(cell).some(focusElement))) {
    event.preventDefault();
  }
};
