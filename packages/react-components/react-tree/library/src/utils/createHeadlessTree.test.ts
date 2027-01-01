import { createHeadlessTree } from './createHeadlessTree';
import { ImmutableSet } from './ImmutableSet';

describe('createHeadlessTree', () => {
  const visibleValues = (open: string[], props: { value: string; parentValue?: string }[]) =>
    Array.from(createHeadlessTree(props).visibleItems(ImmutableSet.from(open)), item => item.value);

  it('should list only the items whose ancestors are all open', () => {
    const props = [
      { value: 'a' },
      { value: 'a-1', parentValue: 'a' },
      { value: 'a-1-1', parentValue: 'a-1' },
      { value: 'b' },
    ];

    expect(visibleValues([], props)).toEqual(['a', 'b']);
    expect(visibleValues(['a-1'], props)).toEqual(['a', 'b']);
    expect(visibleValues(['a'], props)).toEqual(['a', 'a-1', 'b']);
    expect(visibleValues(['a', 'a-1'], props)).toEqual(['a', 'a-1', 'a-1-1', 'b']);
  });

  it('should check the ancestors of an item that was replaced under another parent', () => {
    const props = [{ value: 'a' }, { value: 'b' }, { value: 'x', parentValue: 'a' }, { value: 'x', parentValue: 'b' }];

    // "x" is listed under both parents, and its last definition places it under "b", which is closed.
    expect(visibleValues(['a'], props)).toEqual(['a', 'b']);
  });
});
