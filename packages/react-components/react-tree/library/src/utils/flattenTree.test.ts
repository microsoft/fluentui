import { flattenTree_unstable } from './flattenTree';

describe('flattenTree_unstable', () => {
  it('should list each item before its subtree', () => {
    const result = flattenTree_unstable([{ value: 'a', subtree: [{ value: 'a-1' }] }, { value: 'b' }]);

    expect(result).toEqual([
      { value: 'a', parentValue: undefined, 'aria-level': 1, 'aria-posinset': 1, 'aria-setsize': 2 },
      { value: 'a-1', parentValue: 'a', 'aria-level': 2, 'aria-posinset': 1, 'aria-setsize': 1 },
      { value: 'b', parentValue: undefined, 'aria-level': 1, 'aria-posinset': 2, 'aria-setsize': 2 },
    ]);
  });

  it('should flatten a very large subtree', () => {
    const subtree = Array.from({ length: 200_000 }, (_, i) => ({ value: i }));

    expect(flattenTree_unstable([{ value: 'root', subtree }])).toHaveLength(200_001);
  });
});
