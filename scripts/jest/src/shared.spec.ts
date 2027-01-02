const { parseMaxWorkersValue, resolveMaxWorkers } = require('./shared');

describe('shared Jest worker policy', () => {
  describe('parseMaxWorkersValue', () => {
    it('parses positive integers and valid percentages', () => {
      expect(parseMaxWorkersValue('1')).toBe(1);
      expect(parseMaxWorkersValue(' 2 ')).toBe(2);
      expect(parseMaxWorkersValue('50%')).toBe('50%');
      expect(parseMaxWorkersValue('100%')).toBe('100%');
    });

    it('rejects empty, zero, negative, and malformed values', () => {
      expect(parseMaxWorkersValue(undefined)).toBeUndefined();
      expect(parseMaxWorkersValue('')).toBeUndefined();
      expect(parseMaxWorkersValue('0')).toBeUndefined();
      expect(parseMaxWorkersValue('-2')).toBeUndefined();
      expect(parseMaxWorkersValue('0%')).toBeUndefined();
      expect(parseMaxWorkersValue('101%')).toBeUndefined();
      expect(parseMaxWorkersValue('auto')).toBeUndefined();
    });
  });

  describe('resolveMaxWorkers', () => {
    it('defaults to defaultCi in CI and defaultLocal locally', () => {
      expect(resolveMaxWorkers({ defaultCi: 1, defaultLocal: '50%', env: { CI: 'true' } })).toBe(1);
      expect(resolveMaxWorkers({ defaultCi: 2, defaultLocal: '50%', env: { GITHUB_ACTIONS: 'true' } })).toBe(2);
      expect(resolveMaxWorkers({ defaultCi: 2, defaultLocal: '50%', env: {} })).toBe('50%');
    });

    it('does not collide with v8 FLUENT_JEST_WORKER', () => {
      expect(
        resolveMaxWorkers({
          defaultCi: 1,
          defaultLocal: '50%',
          env: { CI: 'true', FLUENT_JEST_WORKER: '2' },
        }),
      ).toBe(1);
    });

    it('applies package-specific envVar before FLUENT_JEST_V9_MAX_WORKERS', () => {
      expect(
        resolveMaxWorkers({
          defaultCi: 2,
          envVar: 'FLUENT_JEST_HEADLESS_MAX_WORKERS',
          env: {
            CI: 'true',
            FLUENT_JEST_V9_MAX_WORKERS: '3',
            FLUENT_JEST_HEADLESS_MAX_WORKERS: '1',
          },
        }),
      ).toBe(1);

      expect(
        resolveMaxWorkers({
          defaultCi: 2,
          envVar: 'FLUENT_JEST_HEADLESS_MAX_WORKERS',
          env: {
            CI: 'true',
            FLUENT_JEST_V9_MAX_WORKERS: '3',
          },
        }),
      ).toBe(3);
    });

    it('falls back cleanly when env overrides are invalid', () => {
      expect(
        resolveMaxWorkers({
          defaultCi: 2,
          envVar: 'FLUENT_JEST_HEADLESS_MAX_WORKERS',
          env: {
            CI: 'true',
            FLUENT_JEST_HEADLESS_MAX_WORKERS: '0',
            FLUENT_JEST_V9_MAX_WORKERS: 'invalid',
          },
        }),
      ).toBe(2);
    });
  });
});
