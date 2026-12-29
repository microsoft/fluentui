import * as React from 'react';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { isConformant } from '../../testing/isConformant';
import { Nav } from './Nav';
import { NavCategory } from '../NavCategory';
import { NavCategoryItem } from '../NavCategoryItem';
import { NavItem } from '../NavItem';
import { NavSubItem } from '../NavSubItem';
import { NavSubItemGroup } from '../NavSubItemGroup';

type ItemProps = {
  'aria-disabled'?: boolean;
  disabled?: boolean;
  disabledFocusable?: boolean;
  href?: string;
  onClick?: () => void;
};

describe('Nav', () => {
  isConformant({
    Component: Nav,
    displayName: 'Nav',
    // todo - # 30012, remove when conformance is updated
    disabledTests: ['consistent-callback-args'],
  });
});

describe.each([
  ['NavItem', (props: ItemProps) => <NavItem value="a" {...props} />],
  [
    'NavSubItem',
    (props: ItemProps) => (
      <NavCategory value="category">
        <NavCategoryItem>Category</NavCategoryItem>
        <NavSubItemGroup>
          <NavSubItem value="a" {...props} />
        </NavSubItemGroup>
      </NavCategory>
    ),
  ],
])('%s', (_, renderItem) => {
  const clickItem = (props: ItemProps) => {
    const onClick = jest.fn();
    const onNavItemSelect = jest.fn();
    const { container } = render(
      <Nav defaultOpenCategories={['category']} onNavItemSelect={onNavItemSelect}>
        {renderItem({ ...props, id: 'item', onClick } as ItemProps)}
      </Nav>,
    );
    userEvent.click(container.querySelector('#item')!);
    return { onClick, onNavItemSelect };
  };

  it.each([
    { disabled: true },
    { disabled: true, href: '#a' },
    { disabledFocusable: true },
    { disabledFocusable: true, href: '#a' },
    { 'aria-disabled': true },
  ])('is not selected with %j', props => {
    const { onClick, onNavItemSelect } = clickItem(props);
    expect(onClick).not.toHaveBeenCalled();
    expect(onNavItemSelect).not.toHaveBeenCalled();
  });

  it.each([{}, { href: '#a' }])('is selected with %j', props => {
    const { onClick, onNavItemSelect } = clickItem(props);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onNavItemSelect).toHaveBeenCalledTimes(1);
  });
});
