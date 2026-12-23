import { CommandParser, CommandParserResult, yargsParse } from '../../command';
import { Ok } from '../../helpers/result';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, join } from 'path';

describe('configuration file discovery', () => {
  let root: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'codemods-config-'));
    jest.spyOn(process, 'cwd').mockReturnValue(root);
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    rmSync(root, { recursive: true, force: true });
  });

  function writeConfig(file: string) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(
      join(root, file),
      JSON.stringify({ stringFilters: ['selected'], regexFilters: [], includeMods: true }),
    );
  }

  it('loads one nested config while ignoring node_modules', () => {
    writeConfig('nested/modConfig.json');
    writeConfig('node_modules/dependency/modConfig.json');
    const result = new CommandParser().parseArgs(['--config']);
    expect(result.shouldExit).toBe(false);
    expect(result.modsFilter({ name: 'selected', run: () => Ok({ logs: [] }) })).toBe(true);
    expect(result.modsFilter({ name: 'other', run: () => Ok({ logs: [] }) })).toBe(false);
  });

  it.each(['missing', 'ambiguous'])('reports a %s config instead of running mods', kind => {
    if (kind === 'ambiguous') {
      writeConfig('modConfig.json');
      writeConfig('nested/modConfig.json');
    }
    expect(new CommandParser().parseArgs(['--config']).shouldExit).toBe(true);
    expect(console.log).toHaveBeenCalledWith({
      error: new Error('Error, could not locate correct config file.'),
    });
  });
});

describe('command parser', () => {
  describe('when called with a single argument', () => {
    let result: CommandParserResult;

    beforeAll(() => {
      result = new CommandParser().parseArgs(['node', 'foo', 'bar/baz']);
    });

    it('does not direct the program to exit', () => {
      expect(result.shouldExit).toBeFalsy();
    });
  });
  describe('parses string filters into an array', () => {
    let result: ReturnType<typeof yargsParse>;

    beforeAll(() => {
      result = yargsParse(['node', 'foo', 'bar/baz', '-n', 'one', 'two', '-e']);
    });

    it('has two strings parsed', () => {
      expect(result.modNames!.length).toEqual(2);
    });

    it('first string is one', () => {
      expect(result.modNames![0]).toEqual('one');
    });

    it('exclude is true', () => {
      expect(result.excludeMods).toEqual(true);
    });
  });

  describe('commands parses a filter correctly', () => {
    it('filters to include', () => {
      const result = new CommandParser().parseArgs(['node', 'foo', 'bar/baz', '-n', 'one', 'two']);
      expect(
        result.modsFilter({
          name: 'one',
          run: () => {
            return Ok({ logs: [] });
          },
        }),
      ).toBe(true);
    });
    it('filters to exclude', () => {
      const result = new CommandParser().parseArgs(['node', 'foo', 'bar/baz', '-n', 'one', 'two', '-e']);
      expect(
        result.modsFilter({
          name: 'one',
          run: () => {
            return Ok({ logs: [] });
          },
        }),
      ).toBe(false);
    });
  });
});
