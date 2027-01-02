import { resolve } from 'node:path';

const { parseArgs, selectShardProjects } = require(resolve(
  __dirname,
  '../../../.github/scripts/shard-affected-projects.js',
));

function collectAllShards(
  projects: string[],
  total: number,
  options: Omit<Parameters<typeof selectShardProjects>[1], 'shard' | 'total'> = {},
): string[][] {
  return Array.from({ length: total }, (_, shard) => selectShardProjects(projects, { ...options, shard, total }));
}

describe('shard-affected-projects', () => {
  it('produces disjoint and complete partitions across all shards', () => {
    const projects = ['zeta', 'alpha', 'delta', 'beta', 'gamma', 'alpha', '  epsilon  ', ''];
    const shards = collectAllShards(projects, 3);
    const flat = shards.flat();

    expect(flat.length).toBe(new Set(flat).size);
    expect([...flat].sort()).toEqual(['alpha', 'beta', 'delta', 'epsilon', 'gamma', 'zeta']);
  });

  it('applies exclude and includeOnly filters', () => {
    const projects = ['a', 'b', 'c', 'd', 'e'];
    const shards = collectAllShards(projects, 2, {
      exclude: ['b', 'e'],
      includeOnly: ['a', 'b', 'c', 'd'],
    });

    expect(shards.flat().sort()).toEqual(['a', 'c', 'd']);
  });

  it('spreads heavy projects in snake order across shards', () => {
    const projects = ['h1', 'h2', 'h3', 'h4', 'p1', 'p2'];
    const shards = collectAllShards(projects, 3, {
      heavy: ['h1', 'h2', 'h3', 'h4'],
    });

    // Pass 0 (0..2): h1 -> 0, h2 -> 1, h3 -> 2
    // Pass 1 (2..0): h4 -> 2, p1 -> 1, p2 -> 0
    expect(shards[0]).toEqual(['h1', 'p2']);
    expect(shards[1]).toEqual(['h2', 'p1']);
    expect(shards[2]).toEqual(['h3', 'h4']);
  });

  it('gives solo projects dedicated shards and keeps co-located followers attached', () => {
    const projects = ['outlier', 'follower', 'h1', 'h2', 'h3', 'a', 'b'];
    const shards = collectAllShards(projects, 4, {
      solo: ['outlier'],
      heavy: ['h1', 'h2', 'h3'],
      coLocate: [{ follower: 'follower', anchor: 'outlier' }],
    });

    expect(shards[0]).toEqual(['outlier', 'follower']);
    expect(shards[1]).toContain('h1');
    expect(shards[2]).toContain('h2');
    expect(shards[3]).toContain('h3');
    expect(shards.flat().sort()).toEqual([...projects].sort());
  });

  it('never drops projects when solo count exceeds total shards or equals total', () => {
    // More solos than shards with no non-solo projects
    const onlySolosOverflow = collectAllShards(['s1', 's2', 's3'], 2, {
      solo: ['s1', 's2', 's3'],
    });
    expect(onlySolosOverflow[0]).toEqual(['s1']);
    expect(onlySolosOverflow[1]).toEqual(['s2', 's3']);
    expect(onlySolosOverflow.flat().sort()).toEqual(['s1', 's2', 's3']);

    // Solos equal to shards with no non-solo projects
    const onlySolosExact = collectAllShards(['s1', 's2'], 2, {
      solo: ['s1', 's2'],
    });
    expect(onlySolosExact).toEqual([['s1'], ['s2']]);

    // Solos equal to shards WITH non-solo projects
    const solosWithRest = collectAllShards(['s1', 's2', 'a', 'b'], 2, {
      solo: ['s1', 's2'],
    });
    expect(solosWithRest[0]).toEqual(['s1']);
    expect(solosWithRest[1]).toEqual(['s2', 'a', 'b']);

    // Single shard keeps everything
    const singleShard = collectAllShards(['s1', 'a'], 1, { solo: ['s1'] });
    expect(singleShard).toEqual([['s1', 'a']]);
  });

  it('co-locates follower with anchor when both are present', () => {
    const projects = ['p1', 'p2', 'anchor', 'follower', 'p3', 'p4'];
    const shards = collectAllShards(projects, 3, {
      coLocate: [{ follower: 'follower', anchor: 'anchor' }],
    });

    const anchorShard = shards.findIndex(s => s.includes('anchor'));
    const followerShard = shards.findIndex(s => s.includes('follower'));
    expect(anchorShard).toBeGreaterThanOrEqual(0);
    expect(followerShard).toBe(anchorShard);
    expect(shards.flat().sort()).toEqual([...projects].sort());
  });

  it('retains single project when its co-locate partner is absent', () => {
    const onlyFollower = collectAllShards(['p1', 'follower'], 2, {
      coLocate: [{ follower: 'follower', anchor: 'anchor' }],
    });
    expect(onlyFollower.flat().sort()).toEqual(['follower', 'p1']);

    const onlyAnchor = collectAllShards(['p1', 'anchor'], 2, {
      coLocate: [{ follower: 'follower', anchor: 'anchor' }],
    });
    expect(onlyAnchor.flat().sort()).toEqual(['anchor', 'p1']);
  });

  it('never drops projects on chained or conflicting co-locate pairs', () => {
    const projects = ['a', 'b', 'c', 'd'];

    // Anchor-becomes-follower chain: a:b then b:c
    const chainAB = collectAllShards(projects, 3, {
      coLocate: [
        { follower: 'a', anchor: 'b' },
        { follower: 'b', anchor: 'c' },
      ],
    });
    expect(chainAB.flat().sort()).toEqual(projects);
    expect(chainAB.flat().length).toBe(projects.length);

    // Follower-becomes-anchor chain: b:a then a:c
    const chainBA = collectAllShards(projects, 3, {
      coLocate: [
        { follower: 'b', anchor: 'a' },
        { follower: 'a', anchor: 'c' },
      ],
    });
    expect(chainBA.flat().sort()).toEqual(projects);
    expect(chainBA.flat().length).toBe(projects.length);

    // Direct cycle: a:b and b:a
    const cycle = collectAllShards(projects, 2, {
      coLocate: [
        { follower: 'a', anchor: 'b' },
        { follower: 'b', anchor: 'a' },
      ],
    });
    expect(cycle.flat().sort()).toEqual(projects);
    expect(cycle.flat().length).toBe(projects.length);
  });

  it('parses valid CLI arguments and rejects malformed inputs', () => {
    expect(
      parseArgs([
        '--shard',
        '1',
        '--total',
        '4',
        '--exclude',
        'a,b',
        '--include-only',
        'c,d',
        '--heavy',
        'c',
        '--solo',
        's1',
        '--co-locate',
        'd:c',
      ]),
    ).toEqual({
      shard: 1,
      total: 4,
      exclude: ['a', 'b'],
      includeOnly: ['c', 'd'],
      heavy: ['c'],
      solo: ['s1'],
      coLocate: [{ follower: 'd', anchor: 'c' }],
    });

    expect(() => parseArgs(['--shard', '0'])).toThrow(/Usage:/);
    expect(() => parseArgs(['--shard', '0', '--total', '2', '--co-locate', 'invalid'])).toThrow(/Invalid --co-locate/);
    expect(() => parseArgs(['--unknown'])).toThrow(/Unknown or incomplete/);
  });
});
