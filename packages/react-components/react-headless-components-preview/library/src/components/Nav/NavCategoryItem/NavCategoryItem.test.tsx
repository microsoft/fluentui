import * as React from 'react';
import { render, fireEvent } from '@testing-library/react';
import { Nav } from '../Nav';
import { NavCategory } from '../NavCategory';
import { NavCategoryItem } from './NavCategoryItem';
import { NavSubItemGroup } from '../NavSubItemGroup';
import { NavSubItem } from '../NavSubItem';

describe('NavCategoryItem', () => {
  it('does not set data-open, data-selected, or data-disabled by default', () => {
    const result = render(
      <Nav>
        <NavCategory value="cat1">
          <NavCategoryItem>Category 1</NavCategoryItem>
          <NavSubItemGroup>
            <NavSubItem value="sub1">Sub Item 1</NavSubItem>
          </NavSubItemGroup>
        </NavCategory>
      </Nav>,
    );

    const categoryItem = result.getByText('Category 1');
    expect(categoryItem).not.toHaveAttribute('data-open');
    expect(categoryItem).not.toHaveAttribute('data-selected');
    expect(categoryItem).not.toHaveAttribute('data-disabled');
  });

  it('sets data-open when the category is open', () => {
    const result = render(
      <Nav defaultOpenCategories={['cat1']}>
        <NavCategory value="cat1">
          <NavCategoryItem>Category 1</NavCategoryItem>
          <NavSubItemGroup>
            <NavSubItem value="sub1">Sub Item 1</NavSubItem>
          </NavSubItemGroup>
        </NavCategory>
      </Nav>,
    );

    expect(result.getByText('Category 1')).toHaveAttribute('data-open');
  });

  it('removes data-open when the category is toggled closed', () => {
    const result = render(
      <Nav defaultOpenCategories={['cat1']}>
        <NavCategory value="cat1">
          <NavCategoryItem>Category 1</NavCategoryItem>
          <NavSubItemGroup>
            <NavSubItem value="sub1">Sub Item 1</NavSubItem>
          </NavSubItemGroup>
        </NavCategory>
      </Nav>,
    );

    fireEvent.click(result.getByText('Category 1'));
    expect(result.getByText('Category 1')).not.toHaveAttribute('data-open');
  });

  it('sets data-selected when the category is the selected category and closed', () => {
    const result = render(
      <Nav defaultSelectedCategoryValue="cat1">
        <NavCategory value="cat1">
          <NavCategoryItem>Category 1</NavCategoryItem>
          <NavSubItemGroup>
            <NavSubItem value="sub1">Sub Item 1</NavSubItem>
          </NavSubItemGroup>
        </NavCategory>
      </Nav>,
    );

    expect(result.getByText('Category 1')).toHaveAttribute('data-selected');
  });

  it('sets data-disabled when the category item is disabled', () => {
    const result = render(
      <Nav>
        <NavCategory value="cat1">
          <NavCategoryItem disabled>Category 1</NavCategoryItem>
          <NavSubItemGroup>
            <NavSubItem value="sub1">Sub Item 1</NavSubItem>
          </NavSubItemGroup>
        </NavCategory>
      </Nav>,
    );

    expect(result.getByText('Category 1')).toHaveAttribute('data-disabled');
  });

  describe('toggling and semantics', () => {
    const renderCategory = (props: React.ComponentProps<typeof NavCategoryItem> = {}) =>
      render(
        <Nav defaultSelectedCategoryValue="cat1">
          <NavCategory value="cat1">
            <NavCategoryItem {...props}>Category 1</NavCategoryItem>
            <NavSubItemGroup>
              <NavSubItem value="sub1">Sub Item 1</NavSubItem>
            </NavSubItemGroup>
          </NavCategory>
        </Nav>,
      );

    it('does not toggle when the consumer prevents the default action of the click', () => {
      const result = renderCategory({ onClick: event => event.preventDefault() });

      fireEvent.click(result.getByRole('button'));
      expect(result.getByRole('button')).toHaveAttribute('aria-expanded', 'false');
    });

    it('calls the consumer onClick before toggling', () => {
      const onClick = jest.fn();
      const result = renderCategory({ onClick });

      fireEvent.click(result.getByRole('button', { name: 'Category 1' }));
      expect(onClick).toHaveBeenCalledTimes(1);
      expect(result.getByRole('button', { name: 'Category 1' })).toHaveAttribute('aria-expanded', 'true');
    });

    it.each([true, 'true'] as const)(
      'does not toggle, call onClick or perform the default action when aria-disabled is %p',
      ariaDisabled => {
        const onClick = jest.fn();
        const result = renderCategory({ 'aria-disabled': ariaDisabled, onClick });

        const notCanceled = fireEvent.click(result.getByRole('button'));
        expect(notCanceled).toBe(false);
        expect(onClick).not.toHaveBeenCalled();
        expect(result.getByRole('button')).toHaveAttribute('aria-expanded', 'false');
        expect(result.getByRole('button')).toHaveAttribute('data-disabled');
      },
    );

    it('does not submit a surrounding form when aria-disabled', () => {
      const onSubmit = jest.fn((event: React.FormEvent) => event.preventDefault());
      const result = render(
        <form onSubmit={onSubmit}>
          <Nav>
            <NavCategory value="cat1">
              <NavCategoryItem aria-disabled type="submit">
                Category 1
              </NavCategoryItem>
              <NavSubItemGroup>
                <NavSubItem value="sub1">Sub Item 1</NavSubItem>
              </NavSubItemGroup>
            </NavCategory>
          </Nav>
        </form>,
      );

      fireEvent.click(result.getByRole('button'));
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it('preserves an explicit aria-current and otherwise reflects the selection', () => {
      const result = renderCategory();
      expect(result.getByRole('button')).toHaveAttribute('aria-current', 'page');

      result.rerender(
        <Nav defaultSelectedCategoryValue="cat1">
          <NavCategory value="cat1">
            <NavCategoryItem aria-current="location">Category 1</NavCategoryItem>
          </NavCategory>
        </Nav>,
      );
      expect(result.getByRole('button')).toHaveAttribute('aria-current', 'location');
    });

    it('hides the icon from assistive technology unless the consumer overrides it', () => {
      const icon = { children: 'icon', 'data-testid': 'icon' };
      const result = renderCategory({ icon });
      expect(result.getByTestId('icon')).toHaveAttribute('aria-hidden', 'true');

      result.rerender(
        <Nav>
          <NavCategory value="cat1">
            <NavCategoryItem icon={{ ...icon, 'aria-hidden': false }}>Category 1</NavCategoryItem>
          </NavCategory>
        </Nav>,
      );
      expect(result.getByTestId('icon')).toHaveAttribute('aria-hidden', 'false');
    });
  });
});
