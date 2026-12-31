import { RULE_NAME as noRestrictedGlobalsName, rule as noRestrictedGlobals } from './rules/no-restricted-globals';
import { RULE_NAME as noMissingJsxPragmaName, rule as noMissingJsxPragma } from './rules/no-missing-jsx-pragma';
import {
  RULE_NAME as consistentCallbackTypeName,
  rule as consistentCallbackType,
} from './rules/consistent-callback-type';
import { RULE_NAME as baseHookSignatureName, rule as baseHookSignature } from './rules/base-hook-signature';
import { RULE_NAME as styleHookSignatureName, rule as styleHookSignature } from './rules/style-hook-signature';
import {
  RULE_NAME as baseHookNoForbiddenRuntimeName,
  rule as baseHookNoForbiddenRuntime,
} from './rules/base-hook-no-forbidden-runtime';
import { RULE_NAME as preferDirectReexportName, rule as preferDirectReexport } from './rules/prefer-direct-reexport';
import {
  RULE_NAME as consistentPackageImportsName,
  rule as consistentPackageImports,
} from './rules/consistent-package-imports';

/**
 * Import your custom workspace rules at the top of this file.
 *
 * For example:
 *
 * import { RULE_NAME as myCustomRuleName, rule as myCustomRule } from './rules/my-custom-rule';
 *
 * In order to quickly get started with writing rules you can use the
 * following generator command and provide your desired rule name:
 *
 * ```sh
 * npx nx g nx g @fluentui/workspace-plugin:eslint-rule {{ NEW_RULE_NAME }}
 * ```
 */

module.exports = {
  /**
   * Apply the imported custom rules here.
   *
   * For example (using the example import above):
   *
   * rules: {
   *  [myCustomRuleName]: myCustomRule
   * }
   */
  rules: {
    [consistentPackageImportsName]: consistentPackageImports,
    [consistentCallbackTypeName]: consistentCallbackType,
    [baseHookSignatureName]: baseHookSignature,
    [styleHookSignatureName]: styleHookSignature,
    [baseHookNoForbiddenRuntimeName]: baseHookNoForbiddenRuntime,
    [preferDirectReexportName]: preferDirectReexport,
    [noRestrictedGlobalsName]: noRestrictedGlobals,
    [noMissingJsxPragmaName]: noMissingJsxPragma,
  },
};
