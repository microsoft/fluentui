import type { MenuBaseProps } from '@fluentui/react-menu';
import type { PositioningShorthand } from '../../positioning';

export type MenuProps = Omit<MenuBaseProps, 'positioning' | 'openOnContext'> & {
  /**
   * Configures the positioned menu.
   */
  positioning?: PositioningShorthand;

  /**
   * Opens the menu on right click (context menu), removes all other menu open interactions.
   *
   * The menu is positioned next to a virtual element at the pointer, which CSS anchor positioning can't anchor to: it
   * needs the JavaScript fallback of a `PositioningEngineProvider`, e.g.
   * `<PositioningEngineProvider fallback={createJsPositioningFallback()}>` with `createJsPositioningFallback` of
   * `@fluentui/react-headless-components-preview/positioning-js`. Without one, the menu only gets its `data-placement`.
   *
   * @default false
   */
  openOnContext?: boolean;
};

export type {
  MenuBaseState as MenuState,
  MenuContextValue,
  MenuOpenChangeData,
  MenuOpenEvent,
  MenuContextValues,
} from '@fluentui/react-menu';
