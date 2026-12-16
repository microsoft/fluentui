import * as React from 'react';
import { CollapsibleSection } from '@fluentui/react-experiments';
import {
  Announced,
  Async,
  css,
  FocusZone,
  Icon,
  IIconProps,
  ISearchBoxStyles,
  Link,
  SearchBox,
  IContextualMenuProps,
  DefaultPalette,
  IButtonStyles,
  IconButton,
  getRTL,
} from '@fluentui/react';
import type { INavPage, INavProps } from '@fluentui/react-docsite-components/lib/index2';
import { isPageActive, hasActiveChild } from '@fluentui/react-docsite-components/lib/utilities/activePage';
import { getItem, setItem } from '@fluentui/utilities/lib/sessionStorage';
import * as styles from './Nav.module.scss';

type NavSortState = 'alphabetized' | 'categories';

export interface IDocsiteNavProps extends INavProps {
  isSmallScreen?: boolean;
  navigationLabel?: string;
}

interface INavState {
  /** Search query as typed by the user. May contain special characters (don't use as a regex). */
  searchQuery: string;
  searchAnnouncement: string;
  sortState: NavSortState;
  collapsedCategories: Map<INavPage, boolean>;
}

const searchBoxStyles: ISearchBoxStyles = {
  iconContainer: {
    marginRight: 8,
  },
};
const sortButtonStyles: IButtonStyles = {
  rootExpanded: {
    // the website always uses the default palette, so this is okay
    background: DefaultPalette.neutralLighter,
  },
  icon: {
    position: 'absolute',
    margin: 0,
  },
};
const menuIconProps: IIconProps = { iconName: '' };

const sortStateKey = 'navSortState';

export class Nav extends React.Component<IDocsiteNavProps, INavState> {
  private _menuProps: IContextualMenuProps;
  private _nav = React.createRef<HTMLElement>();
  private _async = new Async(this);
  private _announceSearchResults = this._async.debounce(() => {
    const count = this._nav.current?.querySelectorAll('a[href]').length || 0;
    const { searchQuery } = this.state;
    const results = count === 1 ? '1 result' : `${count} results`;
    this.setState({
      searchAnnouncement: searchQuery
        ? count
          ? `${results} for "${searchQuery}".`
          : `No results for "${searchQuery}".`
        : `Search cleared. ${results} available.`,
    });
  }, 300);

  public constructor(props: IDocsiteNavProps) {
    super(props);

    this.state = {
      searchQuery: '',
      searchAnnouncement: '',
      sortState: (getItem(sortStateKey) as NavSortState | undefined) || 'categories',
      collapsedCategories: new Map(),
    };

    this._menuProps = {
      items: [
        {
          key: 'categories',
          text: 'Categories',
          iconProps: { iconName: 'GroupedList', styles: { root: { fontSize: 16 } } },
          onClick: this._setSortState.bind(this, 'categories'),
        },
        {
          key: 'alphabetized',
          text: 'Alphabetical',
          iconProps: { iconName: 'Ascending', styles: { root: { fontSize: 16 } } },
          onClick: this._setSortState.bind(this, 'alphabetized'),
        },
      ],
    };
  }

  public componentDidUpdate(prevProps: IDocsiteNavProps) {
    if (prevProps.pages !== this.props.pages) {
      this._announceSearchResults.cancel();
      this.setState({ searchQuery: '', searchAnnouncement: '' });
    }
  }

  public componentWillUnmount() {
    this._async.dispose();
  }

  public render(): React.ReactElement | null {
    const { pages, searchablePageTitle, isSmallScreen, navigationLabel } = this.props;
    const { sortState } = this.state;
    if (!pages) {
      return null;
    }

    const links = (
      <nav ref={this._nav} className={styles.nav} aria-label={navigationLabel || searchablePageTitle || 'Pages'}>
        {sortState === 'alphabetized' && searchablePageTitle
          ? this._renderSortedLinks(pages)
          : this._renderLinkList(pages, false)}
      </nav>
    );

    return (
      <div className={styles.navWrapper}>
        {searchablePageTitle && pages.length > 1 && this._renderSearchBox(searchablePageTitle)}
        {isSmallScreen ? <div>{links}</div> : <FocusZone>{links}</FocusZone>}
      </div>
    );
  }

  private _renderLinkList = (pages: INavPage[], isSubMenu: boolean): React.ReactElement<any> => {
    const { searchablePageTitle } = this.props;
    const { sortState } = this.state;

    const list = pages
      .filter((page: INavPage) => !page.isHiddenFromMainNav)
      .map((page: INavPage, linkIndex: number) => {
        if (page.isCategory && page.isSearchable && sortState === 'alphabetized') {
          return page.pages!.map((innerPage: INavPage, innerLinkIndex: number) =>
            this._renderLink(innerPage, innerLinkIndex),
          );
        } else if (page.isCategory) {
          return this._renderSection(page, linkIndex);
        }
        return this._renderLink(page, linkIndex);
      });

    return (
      <ul
        className={css(styles.links, isSubMenu && styles.isSubMenu)}
        aria-label={`${searchablePageTitle || ''} section navigation`}
      >
        {list}
      </ul>
    );
  };

  private _renderLink = (page: INavPage, linkIndex: number): React.ReactElement => {
    const searchQuery = this.state.searchQuery.toLowerCase();
    const childLinks = page.pages ? this._renderLinkList(page.pages, true) : null;
    const text = page.title;
    let linkText = <>{text}</>;

    // Highlight search query within link.
    if (searchQuery) {
      const matchIndex = text.toLowerCase().indexOf(searchQuery);
      if (matchIndex >= 0) {
        const before = text.slice(0, matchIndex);
        const match = text.slice(matchIndex, matchIndex + searchQuery.length);
        const after = text.slice(matchIndex + searchQuery.length);
        const highlightMatch = <span className={styles.matchesFilter}>{match}</span>;
        linkText = (
          <>
            {before}
            {highlightMatch}
            {after}
          </>
        );
      }
    }

    return (
      <li
        className={css(
          styles.link,
          isPageActive(page.url!) && styles.isActive,
          hasActiveChild(page) && styles.hasActiveChild,
          page.isHomePage && styles.isHomePage,
        )}
        key={linkIndex + page.url!}
      >
        {page.title.toLowerCase().indexOf(searchQuery) !== -1 && (
          <Link href={page.url} onClick={this._onLinkClick} target={page.isExternal ? '_blank' : undefined}>
            {linkText}
            {page.isExternal && (
              <Icon iconName="NavigateExternalInline" className={styles.externalIcon} aria-label="(external)" />
            )}
          </Link>
        )}

        {childLinks}
      </li>
    );
  };

  private _onLinkClick = (ev: React.MouseEvent<HTMLElement>) => {
    if (this.props.onLinkClick) {
      return this.props.onLinkClick(ev);
    }
    this.setState({
      searchQuery: '',
    });
  };

  private _renderSection = (page: INavPage, sectionIndex: number) => {
    if (page.isCategory && page.pages && this._hasMatchChild(page)) {
      const key = `${page.title}-${sectionIndex}`;
      return (
        <li key={key} className={css(styles.section, hasActiveChild(page) && styles.hasActiveChild)}>
          <CollapsibleSection
            collapsed={this._isCategoryCollapsed(page)}
            title={{
              text: page.title,
              onClick: ev => {
                this._setCategoryCollapsed(page, !this._isCategoryCollapsed(page));
                ev.preventDefault();
                ev.stopPropagation();
              },
              onKeyDown: ev => this._onCategoryKeyDown(page, ev),
            }}
          >
            {this._renderLinkList(page.pages, false)}
          </CollapsibleSection>
        </li>
      );
    }
  };

  private _isCategoryCollapsed = (page: INavPage): boolean =>
    this.state.collapsedCategories.get(page) ?? !hasActiveChild(page);

  private _setCategoryCollapsed = (page: INavPage, collapsed: boolean): void => {
    this.setState(state => ({
      collapsedCategories: new Map(state.collapsedCategories).set(page, collapsed),
    }));
  };

  private _onCategoryKeyDown = (page: INavPage, ev: React.KeyboardEvent<Element>): void => {
    const collapseKey = getRTL() ? 'ArrowRight' : 'ArrowLeft';
    const expandKey = getRTL() ? 'ArrowLeft' : 'ArrowRight';
    const collapsed = this._isCategoryCollapsed(page);
    if ((ev.key === collapseKey && !collapsed) || (ev.key === expandKey && collapsed)) {
      this._setCategoryCollapsed(page, !collapsed);
      ev.preventDefault();
      ev.stopPropagation();
    }
  };

  private _renderSortedLinks(pages: INavPage[]): React.ReactElement<{}> {
    const flatten = (pgs: INavPage[]): INavPage[] => {
      let links: INavPage[] = [];
      pgs.forEach((page: INavPage) => {
        if (!page.isCategory) {
          links.push(page);
        }
        if (page.pages) {
          links = links.concat(flatten(page.pages));
        }
      });
      return links;
    };
    const flatLinks = flatten(pages);
    flatLinks.sort((a: INavPage, b: INavPage) => {
      // Casing can affect sorting, so convert to lower case.
      const titleA = a.title.toLocaleLowerCase();
      const titleB = b.title.toLocaleLowerCase();
      return titleA > titleB ? 1 : titleA < titleB ? -1 : 0;
    });

    return this._renderLinkList(flatLinks, false);
  }

  private _renderSearchBox = (sectionTitle: string) => {
    const { searchQuery, sortState } = this.state;

    return (
      <div className={styles.searchBoxWrapper}>
        <SearchBox
          className={styles.searchBox}
          placeholder={`Search ${sectionTitle}`}
          value={searchQuery}
          onChange={this._onSearchQueryChanged}
          onClick={this.props.onSearchBoxClick}
          underlined={true}
          styles={searchBoxStyles}
          ariaLabel={`Search ${sectionTitle} pages`}
        />
        <Announced message={this.state.searchAnnouncement} />
        <IconButton
          className={styles.filterButton}
          title="Sort list"
          iconProps={{
            iconName: sortState === 'alphabetized' ? 'Ascending' : 'GroupedList',
          }}
          styles={sortButtonStyles}
          menuIconProps={menuIconProps}
          menuProps={this._menuProps}
        />
      </div>
    );
  };

  private _onSearchQueryChanged = (ev: React.ChangeEvent<HTMLInputElement>, newValue: string) => {
    this.setState(
      {
        searchQuery: newValue || '',
        sortState: newValue ? 'alphabetized' : this.state.sortState,
      },
      this._announceSearchResults,
    );
  };

  private _hasMatchChild = (page: INavPage): boolean => {
    const searchQuery = this.state.searchQuery.toLowerCase();
    const checkPage = (pg: INavPage) =>
      pg.title.toLowerCase().indexOf(searchQuery) !== -1 || (!!pg.pages && pg.pages.some(checkPage));
    return checkPage(page);
  };

  private _setSortState = (sortState: NavSortState) => {
    setItem(sortStateKey, sortState);
    this.setState({ sortState });
  };
}
