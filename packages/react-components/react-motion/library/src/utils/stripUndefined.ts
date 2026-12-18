/**
 * Returns a shallow copy of `params` omitting own properties whose value is `undefined`
 * (and skipping `'__proto__'`). Defined falsy values such as `0`, `false`, and `''` are preserved.
 *
 * @internal
 */
export function stripUndefined<Params extends Record<string, unknown>>(params: Partial<Params>): Partial<Params> {
  const result: Partial<Params> = {};
  for (const key of Object.keys(params) as (keyof Params)[]) {
    if (key !== '__proto__' && params[key] !== undefined) {
      result[key] = params[key];
    }
  }
  return result;
}
