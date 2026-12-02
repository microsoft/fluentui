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
 * React only copies string keys into props. String keys starting with `__` are escaped with an extra `_`, so they
 * cannot be confused with these.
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
    const { esTreeNodeToTSNodeMap, program } = ESLintUtils.getParserServices(context);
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
     * @param {TSESTree.ObjectExpression} object
     * @param {TSESTree.SpreadElement} spread
     * @param {string} name
     * @param {ts.Node} location
     * @returns {boolean} whether a later entry always replaces the value `spread` gives `name`: an explicit key,
     * or a spread whose every object member has `name` as a required property
     */
    function isOverriddenAfter(object, spread, name, location) {
      const index = object.properties.indexOf(spread);
      return object.properties.slice(index + 1).some(property => {
        if (property.type === AST_NODE_TYPES.Property) {
          return getPropertyKey(property) === name;
        }
        const later = getSpreadValues(getType(property.argument), name, location);
        return later !== undefined && !later.keepsEarlier;
      });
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

    /** @param {ts.Symbol} symbol */
    function isSetterOnly(symbol) {
      // eslint-disable-next-line no-bitwise
      const flags = symbol.getFlags() & ts.SymbolFlags.Accessor;
      return flags === ts.SymbolFlags.SetAccessor;
    }

    /** @param {ts.Declaration} declaration */
    const isPrivateIdentifierClassElement = declaration =>
      (ts.isPropertyDeclaration(declaration) ||
        ts.isMethodDeclaration(declaration) ||
        ts.isGetAccessorDeclaration(declaration) ||
        ts.isSetAccessorDeclaration(declaration)) &&
      ts.isPrivateIdentifier(declaration.name);

    /**
     * Object spread only copies own enumerable properties, so class methods and accessors, which live on the
     * prototype, and `#private` class members are not copied. Object literal methods and accessors, and other class
     * fields (including `private` ones), are own properties. Mirrors TypeScript's spread type.
     * @param {ts.Symbol} symbol
     */
    function isSpreadable(symbol) {
      // eslint-disable-next-line no-bitwise
      const isMethodOrAccessor = (symbol.getFlags() & (ts.SymbolFlags.Method | ts.SymbolFlags.Accessor)) !== 0;
      const declarations = symbol.declarations ?? [];
      return (
        !declarations.some(isPrivateIdentifierClassElement) &&
        (!isMethodOrAccessor || !declarations.some(declaration => ts.isClassLike(declaration.parent)))
      );
    }

    /**
     * The type a spread copies for a spreadable property: an object literal setter without a getter is copied as
     * `undefined`, as in TypeScript's spread type. Accessors with a getter are copied with the getter type.
     * @param {ts.Symbol} prop
     * @param {ts.Node} location
     */
    function getSpreadPropertyType(prop, location) {
      return isSetterOnly(prop)
        ? typeChecker.getUndefinedType()
        : typeChecker.getTypeOfSymbolAtLocation(prop, location);
    }

    /** @type {boolean | undefined} */
    let useDefineForClassFields;

    /**
     * The effective `useDefineForClassFields`, defaulting from the target as TypeScript does: true for ES2022 and
     * later, where an unset or ES3 target defaults from `module` (ES2022 for Node16, ESNext for NodeNext, else ES5).
     */
    function getUseDefineForClassFields() {
      if (useDefineForClassFields === undefined) {
        const options = program.getCompilerOptions();
        const target =
          (options.target === ts.ScriptTarget.ES3 ? undefined : options.target) ??
          (options.module === ts.ModuleKind.Node16
            ? ts.ScriptTarget.ES2022
            : options.module === ts.ModuleKind.NodeNext
            ? ts.ScriptTarget.ESNext
            : ts.ScriptTarget.ES5);
        useDefineForClassFields = options.useDefineForClassFields ?? target >= ts.ScriptTarget.ES2022;
      }
      return useDefineForClassFields;
    }

    /**
     * Whether a class field declaration may emit no own property: a `declare` field never emits one, and an
     * uninitialized field only does with `useDefineForClassFields`. Either is still set if the constructor assigns it.
     * Initialized fields, constructor parameter properties, fields of ambient classes, abstract fields and other typed
     * declarations are trusted as own properties.
     * @param {ts.Declaration} declaration
     */
    function isPossiblyAbsentField(declaration) {
      if (!ts.isPropertyDeclaration(declaration)) {
        return false;
      }
      const modifiers = ts.getModifiers(declaration) ?? [];
      if (modifiers.some(modifier => modifier.kind === ts.SyntaxKind.DeclareKeyword)) {
        return true;
      }
      return (
        !declaration.initializer &&
        // eslint-disable-next-line no-bitwise
        (declaration.flags & ts.NodeFlags.Ambient) === 0 &&
        !modifiers.some(modifier => modifier.kind === ts.SyntaxKind.AbstractKeyword) &&
        !getUseDefineForClassFields()
      );
    }

    /** @param {ts.Symbol} prop */
    function mayBeUnset(prop) {
      const declarations = prop.declarations ?? [];
      return isOptional(prop) || (declarations.length > 0 && declarations.every(isPossiblyAbsentField));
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
        const property = typeChecker.getPropertyOfType(apparent, name);
        // A prototype member is not copied, so the key stays unset unless an index signature may set it.
        const prop = property && isSpreadable(property) ? property : undefined;
        const propType = prop ? getSpreadPropertyType(prop, location) : getIndexType(apparent, name);
        if (propType) {
          types.push(propType);
        }
        if (!prop || mayBeUnset(prop)) {
          keepsEarlier = true;
        }
      }
      return { types, keepsEarlier };
    }

    /**
     * The type reading an explicit entry of an object literal gives: the value's type, the getter's type for an
     * accessor, or `undefined` for a setter without a getter, as object spread copies them.
     * @param {TSESTree.ObjectExpression} object
     * @param {TSESTree.Property} property
     * @param {ts.Node} location
     * @returns {ts.Type | undefined}
     */
    function getEntryType(object, property, location) {
      if (property.kind === 'init') {
        return getType(property.value);
      }
      const key = getPropertyKey(property);
      const objectType = getType(object);
      const symbol = key !== undefined && objectType ? typeChecker.getPropertyOfType(objectType, key) : undefined;
      return symbol && getSpreadPropertyType(symbol, location);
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
            const accessorType = property.kind === 'init' ? undefined : getEntryType(options, property, location);
            if (property.kind !== 'init' && !accessorType) {
              maybeUnknown = true;
              continue;
            }
            sources = accessorType ? [{ type: accessorType }] : [{ node: property.value }];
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
            const type = getEntryType(object, property, location);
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
     * React omits `undefined` and `null` attributes from the DOM. Setter-only object literal accessors spread as
     * `undefined`.
     * @param {ts.Symbol} prop
     * @param {ts.Node} location
     */
    function isNeverSet(prop, location) {
      const type = getSpreadPropertyType(prop, location);
      return getConstituents(type).every(
        t =>
          isTypeFlagSet(t, ts.TypeFlags.Never) ||
          isTypeFlagSet(t, ts.TypeFlags.Undefined) ||
          isTypeFlagSet(t, ts.TypeFlags.Null),
      );
    }

    /**
     * Whether `type` is `React.ReactElement` (or extends it, like `JSX.Element`).
     * @param {ts.Type} type
     * @returns {boolean}
     */
    function isReactElementType(type) {
      const symbol = type.aliasSymbol ?? type.getSymbol();
      if (symbol?.name === 'ReactElement') {
        return true;
      }
      return type.isClassOrInterface() && (typeChecker.getBaseTypes(type) ?? []).some(isReactElementType);
    }

    /**
     * `resolveShorthand` wraps iterable values and React elements as `{ children: value }`, so their own fields are
     * not rendered as attributes. Object spread copies `Symbol.iterator` and `$$typeof`, so a value is normalized when
     * its type always has an iterator, or a spread of it is always a React element.
     * @param {TSESTree.ObjectExpression} value
     */
    function isNormalizedToChildren(value) {
      const type = getType(value);
      const iterable =
        type !== undefined &&
        getConstituents(type).every(constituent =>
          typeChecker
            .getPropertiesOfType(typeChecker.getApparentType(constituent))
            .some(
              prop =>
                (String(prop.escapedName).startsWith('__@iterator@') || prop.name === '$$typeof') && !isOptional(prop),
            ),
        );
      return (
        iterable ||
        value.properties.some(property => {
          if (property.type !== AST_NODE_TYPES.SpreadElement) {
            return false;
          }
          const spreadType = getType(property.argument);
          return spreadType !== undefined && getConstituents(spreadType).every(isReactElementType);
        })
      );
    }

    /** @param {ts.Type} type */
    const isCallable = type =>
      getConstituents(type).every(
        constituent => typeChecker.getSignaturesOfType(constituent, ts.SignatureKind.Call).length > 0,
      );

    /**
     * Whether `children` of the merged value is always a render function. The slot runtime then calls it instead of
     * rendering the element, so the callback decides which props reach the DOM.
     * @param {TSESTree.ObjectExpression} value
     * @param {ts.Node} location
     */
    function hasRenderCallback(value, location) {
      let callback = false;
      for (const property of value.properties) {
        if (property.type === AST_NODE_TYPES.Property) {
          const match = isKey(property, 'children');
          if (match) {
            const type = getEntryType(value, property, location);
            callback = type !== undefined && isCallable(type);
          } else if (match === undefined) {
            callback = false;
          }
          continue;
        }
        const spread = getSpreadValues(getType(property.argument), 'children', location);
        if (!spread) {
          callback = false;
          continue;
        }
        const allCallable = spread.types.every(isCallable);
        callback = spread.keepsEarlier ? callback && allCallable : spread.types.length > 0 && allCallable;
      }
      return callback;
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
        if (hasRenderCallback(value, location) || isNormalizedToChildren(value)) {
          return;
        }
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

          const invalid = new Set();
          for (const constituent of getSpreadConstituents(spreadType)) {
            for (const prop of typeChecker.getPropertiesOfType(typeChecker.getApparentType(constituent))) {
              const { name } = prop;
              if (
                invalid.has(name) ||
                isSymbolKeyed(prop) ||
                !isSpreadable(prop) ||
                isAlwaysAllowed(name) ||
                isValidOnSomeTag(name) ||
                isNeverSet(prop, location) ||
                isOverriddenAfter(value, spread, name, location)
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
                tags: [...tags].sort().join('> | <'),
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
