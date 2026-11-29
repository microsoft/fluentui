// @ts-check
const { AST_NODE_TYPES, ESLintUtils } = require('@typescript-eslint/utils');
const { isTypeFlagSet } = require('@typescript-eslint/type-utils');
const ts = require('typescript');

const createRule = require('../../utils/createRule');
const { getTypeServices } = require('../../utils/type-services');

/**
 * @import { TSESTree } from '@typescript-eslint/utils'
 */

/**
 * Props that React consumes or that every slot accepts, even though they are not
 * declared on every intrinsic element type.
 */
const ALWAYS_ALLOWED = new Set(['as', 'ref', 'key', 'children']);

/** @param {string} name */
const isAlwaysAllowed = name => ALWAYS_ALLOWED.has(name) || name.startsWith('data-') || name.startsWith('aria-');

/**
 * @param {ts.Type} type
 * @returns {ts.Type[]}
 */
const getConstituents = type => (type.isUnion() ? type.types : [type]);

/**
 * Primitives have no own enumerable keys, so spreading them (e.g. the `false` of `cond && {...}`) adds no props.
 * TypeScript rejects spreading a possibly non-empty string (TS2698), so only `''` reaches here in valid code.
 */
const PRIMITIVE_FLAGS = [
  ts.TypeFlags.StringLike,
  ts.TypeFlags.NumberLike,
  ts.TypeFlags.BigIntLike,
  ts.TypeFlags.BooleanLike,
  ts.TypeFlags.EnumLike,
  ts.TypeFlags.ESSymbolLike,
  ts.TypeFlags.VoidLike,
  ts.TypeFlags.Null,
];

/** @param {ts.Type} type */
const isPrimitive = type => PRIMITIVE_FLAGS.some(flags => isTypeFlagSet(type, flags));

/**
 * @param {ts.Type} type
 * @returns {ts.Type[]} the union constituents that can contribute keys to an object spread
 */
const getSpreadConstituents = type => getConstituents(type).filter(t => !isPrimitive(t));

/** @param {ts.Type} type */
const isUnknownType = type => isTypeFlagSet(type, ts.TypeFlags.Any) || isTypeFlagSet(type, ts.TypeFlags.Unknown);

/**
 * Symbol-keyed properties (`__@name@id`) and private names (`__#id@name`) are never rendered as DOM attributes:
 * React reads props with `for...in`, which skips symbol keys.
 * @param {ts.Symbol} prop
 */
const isSymbolKeyed = prop => {
  const name = String(prop.escapedName);
  return name.startsWith('__@') || name.startsWith('__#');
};

/** @param {ts.Symbol} symbol */
function isOptional(symbol) {
  // eslint-disable-next-line no-bitwise
  return (symbol.getFlags() & ts.SymbolFlags.Optional) !== 0;
}

module.exports = createRule({
  name: 'no-custom-props-in-intrinsic-slot',
  defaultOptions: [],
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow spreading props that are not valid attributes of the intrinsic element into a `slot.always` / `slot.optional` call',
    },
    messages: {
      customProps:
        '{{names}} {{verb}} not valid on <{{tags}}> but {{verb}} spread into the slot, so React renders {{pronoun}} as DOM attributes. Destructure {{pronoun}} before spreading.',
    },
    schema: [],
  },
  create(context) {
    const { esTreeNodeToTSNodeMap } = ESLintUtils.getParserServices(context);
    const { getType, typeChecker } = getTypeServices(context);

    /** @type {Map<string, Set<string>> | undefined} */
    let intrinsicProps;

    /**
     * @param {TSESTree.Property} property
     * @returns {string | undefined} the property's key, or undefined when a computed key is not a single literal type
     */
    function getPropertyKey(property) {
      const { key } = property;
      if (key.type === AST_NODE_TYPES.Identifier && !property.computed) {
        return key.name;
      }
      if (key.type === AST_NODE_TYPES.Literal) {
        return String(key.value);
      }
      if (key.type === AST_NODE_TYPES.TemplateLiteral && key.expressions.length === 0) {
        return key.quasis[0].value.cooked ?? undefined;
      }
      const type = getType(key);
      return type?.isStringLiteral() || type?.isNumberLiteral() ? String(type.value) : undefined;
    }

    /**
     * @param {TSESTree.Property} property
     * @param {string} name
     * @returns {boolean | undefined} whether the property's key is `name`, or undefined when a computed key may be it
     */
    function isKey(property, name) {
      const key = getPropertyKey(property);
      if (key !== undefined) {
        return key === name;
      }
      const type = getType(property.key);
      return type && !typeChecker.isTypeAssignableTo(typeChecker.getStringLiteralType(name), type) ? false : undefined;
    }

    /**
     * Lazily maps every intrinsic tag name to the prop names its JSX type accepts.
     * @param {ts.Node} location
     */
    function getIntrinsicProps(location) {
      if (!intrinsicProps) {
        intrinsicProps = new Map();
        for (const tag of typeChecker.getJsxIntrinsicTagNamesAt(location)) {
          const propsType = typeChecker.getTypeOfSymbolAtLocation(tag, location);
          intrinsicProps.set(tag.name, new Set(typeChecker.getPropertiesOfType(propsType).map(prop => prop.name)));
        }
      }
      return intrinsicProps;
    }

    /**
     * @param {ts.Type | undefined} type
     * @returns {string[] | undefined} intrinsic tag names, or undefined when the element type is a component or unknown
     */
    function getIntrinsicTags(type) {
      if (!type) {
        return undefined;
      }
      const tags = [];
      for (const constituent of getConstituents(type)) {
        if (!constituent.isStringLiteral()) {
          return undefined;
        }
        tags.push(constituent.value);
      }
      return tags.length > 0 ? tags : undefined;
    }

    /**
     * The possible values of `as` while walking the merged slot props in order: a tag name,
     * ABSENT (`as` is unset or nullish, so the slot renders `elementType`) or UNKNOWN (a component or an arbitrary string).
     * @typedef {Set<string | symbol>} AsState
     */
    const ABSENT = Symbol('absent');
    const UNKNOWN = Symbol('unknown');

    /**
     * @param {ts.Type} type
     * @returns {AsState}
     */
    function getAsValues(type) {
      /** @type {AsState} */
      const values = new Set();
      for (const constituent of getConstituents(type)) {
        if (constituent.isStringLiteral()) {
          values.add(constituent.value);
        } else if (
          isTypeFlagSet(constituent, ts.TypeFlags.Undefined) ||
          isTypeFlagSet(constituent, ts.TypeFlags.Null)
        ) {
          values.add(ABSENT);
        } else if (!isTypeFlagSet(constituent, ts.TypeFlags.Never)) {
          values.add(UNKNOWN);
        }
      }
      return values;
    }

    /**
     * @param {ts.Type} type
     * @returns {Set<string>} keys that every constituent of `type` sets as required properties
     */
    function getRequiredKeys(type) {
      /** @type {Set<string> | undefined} */
      let keys;
      for (const constituent of getConstituents(type)) {
        // A primitive member, such as the `false` of `...(enabled && rest)`, sets no keys.
        const own = isPrimitive(constituent)
          ? new Set()
          : new Set(
              typeChecker
                .getPropertiesOfType(typeChecker.getApparentType(constituent))
                .filter(prop => !isOptional(prop))
                .map(prop => prop.name),
            );
        keys = keys ? new Set([...keys].filter(key => own.has(key))) : own;
      }
      return keys ?? new Set();
    }

    /**
     * @param {TSESTree.ObjectExpression} object
     * @param {TSESTree.SpreadElement} spread
     * @returns {Set<string>} keys that are always set after `spread`, explicitly or by a later spread with a
     * required property, so they override the spread value
     */
    function getKeysOverriddenAfter(object, spread) {
      const keys = new Set();
      const index = object.properties.indexOf(spread);
      for (const property of object.properties.slice(index + 1)) {
        if (property.type === AST_NODE_TYPES.SpreadElement) {
          const type = getType(property.argument);
          if (type && !isUnknownType(type)) {
            getRequiredKeys(type).forEach(required => keys.add(required));
          }
          continue;
        }
        const key = getPropertyKey(property);
        if (key !== undefined) {
          keys.add(key);
        }
      }
      return keys;
    }

    /**
     * @param {ts.Type} type an apparent object type
     * @param {string} name
     * @returns {ts.Type | undefined} the value type of an index signature that applies to the key `name`
     */
    function getIndexType(type, name) {
      const key = typeChecker.getStringLiteralType(name);
      return typeChecker.getIndexInfosOfType(type).find(info => typeChecker.isTypeAssignableTo(key, info.keyType))
        ?.type;
    }

    /**
     * What spreading a value of `type` does to the property `name`.
     * @param {ts.Type | undefined} type
     * @param {string} name
     * @param {ts.Node} location
     * @returns {{ types: ts.Type[], keepsEarlier: boolean } | undefined} the possible types the spread gives `name`,
     * and whether it may leave the earlier value in place (a primitive, or a missing, optional or index signature
     * property); undefined when the spread type is unknown
     */
    function getSpreadValues(type, name, location) {
      if (!type || isUnknownType(type)) {
        return undefined;
      }
      /** @type {ts.Type[]} */
      const types = [];
      let keepsEarlier = false;
      for (const constituent of getConstituents(type)) {
        if (isPrimitive(constituent)) {
          keepsEarlier = true;
          continue;
        }
        const apparent = typeChecker.getApparentType(constituent);
        const prop = typeChecker.getPropertyOfType(apparent, name);
        const propType = prop ? typeChecker.getTypeOfSymbolAtLocation(prop, location) : getIndexType(apparent, name);
        if (propType) {
          types.push(propType);
        }
        if (!prop || isOptional(prop)) {
          keepsEarlier = true;
        }
      }
      return { types, keepsEarlier };
    }

    /**
     * A possible value of an option: an explicit property value, or the type of a property from a spread.
     * @typedef {{ node: TSESTree.Node } | { type: ts.Type }} OptionSource
     */

    /**
     * Walks the options object in order, as object spread merges it.
     * @param {TSESTree.ObjectExpression} options
     * @param {string} name
     * @param {ts.Node} location
     * @returns {{ sources: OptionSource[], maybeAbsent: boolean } | undefined} the possible values of the option,
     * or undefined when a spread or computed key that no later entry overrides may set it to something unknown
     */
    function getOptionValues(options, name, location) {
      /** @type {OptionSource[]} */
      let sources = [];
      let maybeAbsent = true;
      let maybeUnknown = false;
      for (const property of options.properties) {
        if (property.type === AST_NODE_TYPES.Property) {
          const match = isKey(property, name);
          if (match) {
            sources = [{ node: property.value }];
            maybeAbsent = false;
            maybeUnknown = false;
          } else if (match === undefined) {
            maybeUnknown = true;
          }
          continue;
        }

        const spread = getSpreadValues(getType(property.argument), name, location);
        if (!spread) {
          maybeUnknown = true;
          continue;
        }
        const spreadSources = spread.types.map(type => ({ type }));
        if (spread.keepsEarlier) {
          sources = [...sources, ...spreadSources];
        } else {
          sources = spreadSources;
          maybeAbsent = false;
          maybeUnknown = false;
        }
      }
      return maybeUnknown ? undefined : { sources, maybeAbsent };
    }

    /** @param {OptionSource} source */
    const getSourceType = source => ('node' in source ? getType(source.node) : source.type);

    /**
     * Applies a spread of `type` on top of `state`: a required `as` replaces it, an optional one may or may not.
     * @param {AsState} state
     * @param {ts.Type | undefined} type
     * @param {ts.Node} location
     * @returns {AsState}
     */
    function spreadAs(state, type, location) {
      const spread = getSpreadValues(type, 'as', location);
      if (!spread) {
        return new Set([...state, UNKNOWN]);
      }
      /** @type {AsState} */
      const next = new Set(spread.keepsEarlier ? state : []);
      spread.types.forEach(asType => getAsValues(asType).forEach(value => next.add(value)));
      return next;
    }

    /**
     * Walks an object literal's entries in order, as object spread merges them.
     * @param {AsState} state
     * @param {TSESTree.ObjectExpression} object
     * @param {ts.Node} location
     * @returns {AsState}
     */
    function mergeObjectAs(state, object, location) {
      let current = state;
      for (const property of object.properties) {
        if (property.type === AST_NODE_TYPES.SpreadElement) {
          current = spreadAs(current, getType(property.argument), location);
        } else {
          const match = isKey(property, 'as');
          if (match) {
            const type = getType(property.value);
            current = type ? getAsValues(type) : new Set([UNKNOWN]);
          } else if (match === undefined) {
            current = new Set([...current, UNKNOWN]);
          }
        }
      }
      return current;
    }

    /**
     * Slots render `as ?? elementType` for intrinsic element types, after merging `{ ...defaultProps, ...value }`.
     * @param {TSESTree.ObjectExpression} value
     * @param {TSESTree.ObjectExpression} options
     * @param {string[]} elementTags
     * @param {ts.Node} location
     * @returns {string[] | undefined} the possible root tags, or undefined when `as` can be something else
     */
    function getRootTags(value, options, elementTags, location) {
      const defaultProps = getOptionValues(options, 'defaultProps', location);
      // Unknown defaultProps make `as` unknown, but a known `as` in the value can still replace it.
      /** @type {AsState} */
      let state = new Set(!defaultProps ? [UNKNOWN] : defaultProps.maybeAbsent ? [ABSENT] : []);
      for (const source of defaultProps?.sources ?? []) {
        /** @type {AsState} */
        const initial = new Set([ABSENT]);
        const merged =
          'node' in source && source.node.type === AST_NODE_TYPES.ObjectExpression
            ? mergeObjectAs(initial, source.node, location)
            : spreadAs(initial, getSourceType(source), location);
        merged.forEach(entry => state.add(entry));
      }
      state = mergeObjectAs(state, value, location);

      if (state.has(UNKNOWN)) {
        return undefined;
      }
      const tags = new Set();
      for (const entry of state) {
        if (entry === ABSENT) {
          elementTags.forEach(tag => tags.add(tag));
        } else if (typeof entry === 'string') {
          tags.add(entry);
        }
      }
      return [...tags];
    }

    /**
     * @param {ts.Symbol} prop
     * @param {ts.Node} location
     */
    function isNeverSet(prop, location) {
      const type = typeChecker.getTypeOfSymbolAtLocation(prop, location);
      return getConstituents(type).every(
        t => isTypeFlagSet(t, ts.TypeFlags.Never) || isTypeFlagSet(t, ts.TypeFlags.Undefined),
      );
    }

    return {
      /** @param {TSESTree.CallExpression} node */
      CallExpression(node) {
        const { callee } = node;
        if (
          callee.type !== AST_NODE_TYPES.MemberExpression ||
          callee.computed ||
          callee.object.type !== AST_NODE_TYPES.Identifier ||
          callee.object.name !== 'slot' ||
          callee.property.type !== AST_NODE_TYPES.Identifier ||
          (callee.property.name !== 'always' && callee.property.name !== 'optional')
        ) {
          return;
        }

        const [value, options] = node.arguments;
        if (value?.type !== AST_NODE_TYPES.ObjectExpression || options?.type !== AST_NODE_TYPES.ObjectExpression) {
          return;
        }

        const spreads = value.properties.filter(
          /** @returns {property is TSESTree.SpreadElement} */
          property => property.type === AST_NODE_TYPES.SpreadElement,
        );
        if (spreads.length === 0) {
          return;
        }

        const location = esTreeNodeToTSNodeMap.get(node);
        const elementType = getOptionValues(options, 'elementType', location);
        if (!elementType || elementType.maybeAbsent) {
          return;
        }
        const elementTags = new Set();
        for (const source of elementType.sources) {
          const sourceTags = getIntrinsicTags(getSourceType(source));
          if (!sourceTags) {
            return;
          }
          sourceTags.forEach(tag => elementTags.add(tag));
        }

        const tags = getRootTags(value, options, [...elementTags], location);
        if (!tags) {
          // `as` can be a component or an unknown string, so the rendered element is unknown.
          return;
        }
        const allProps = getIntrinsicProps(location.getSourceFile());
        const tagProps = tags.map(tag => allProps.get(tag));
        if (tagProps.some(props => !props)) {
          // Unknown tag: nothing to compare against.
          return;
        }

        /** @param {string} name */
        const isValidOnSomeTag = name => tagProps.some(props => props?.has(name));

        for (const spread of spreads) {
          const spreadType = getType(spread.argument);
          if (!spreadType || isUnknownType(spreadType)) {
            continue;
          }

          const overridden = getKeysOverriddenAfter(value, spread);
          const invalid = new Set();
          for (const constituent of getSpreadConstituents(spreadType)) {
            for (const prop of typeChecker.getPropertiesOfType(typeChecker.getApparentType(constituent))) {
              const { name } = prop;
              if (
                isSymbolKeyed(prop) ||
                isAlwaysAllowed(name) ||
                overridden.has(name) ||
                isValidOnSomeTag(name) ||
                isNeverSet(prop, location)
              ) {
                continue;
              }
              invalid.add(name);
            }
          }

          if (invalid.size > 0) {
            const names = [...invalid].sort();
            const plural = names.length > 1;
            context.report({
              node: spread,
              messageId: 'customProps',
              data: {
                names: names.map(name => `\`${name}\``).join(', '),
                tags: tags.join('> | <'),
                verb: plural ? 'are' : 'is',
                pronoun: plural ? 'them' : 'it',
              },
            });
          }
        }
      },
    };
  },
});
