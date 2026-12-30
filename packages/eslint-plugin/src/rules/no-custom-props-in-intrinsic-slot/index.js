// @ts-check
const { AST_NODE_TYPES, ASTUtils, ESLintUtils } = require('@typescript-eslint/utils');
const { isTypeFlagSet } = require('@typescript-eslint/type-utils');
const ts = require('typescript');

const createRule = require('../../utils/createRule');
const { getTypeServices } = require('../../utils/type-services');

/**
 * @import { TSESLint, TSESTree } from '@typescript-eslint/utils'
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

/** Statements that may run their body again, so a write later in the body may reach an earlier read. */
const LOOP_TYPES = new Set([
  AST_NODE_TYPES.DoWhileStatement,
  AST_NODE_TYPES.ForInStatement,
  AST_NODE_TYPES.ForOfStatement,
  AST_NODE_TYPES.ForStatement,
  AST_NODE_TYPES.WhileStatement,
]);

/** Destructuring targets an assigned identifier may be nested in. */
const PATTERN_TYPES = new Set([AST_NODE_TYPES.ArrayPattern, AST_NODE_TYPES.ObjectPattern, AST_NODE_TYPES.RestElement]);

/** Statement lists that run their statements in order, so an earlier statement always runs before a later one. */
const BLOCK_TYPES = new Set([
  AST_NODE_TYPES.BlockStatement,
  AST_NODE_TYPES.Program,
  AST_NODE_TYPES.StaticBlock,
  AST_NODE_TYPES.SwitchCase,
]);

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

/**
 * Whether a property name is the canonical string of a number, which number index signatures apply to.
 * Mirrors TypeScript's `isNumericLiteralName`.
 * @param {string} name
 */
const isNumericName = name => name !== '' && String(Number(name)) === name;

/**
 * Whether a template literal placeholder type accepts a matched string. Mirrors TypeScript's
 * `isValidTypeForTemplateLiteralPlaceholder` for string sources.
 * @param {string} text
 * @param {ts.Type} type
 * @returns {boolean | undefined} undefined when the placeholder type is not one this rule can decide
 */
function matchesPlaceholder(text, type) {
  if (type.isUnion()) {
    return someMatch(type.types.map(constituent => matchesPlaceholder(text, constituent)));
  }
  if (isTypeFlagSet(type, ts.TypeFlags.Any) || isTypeFlagSet(type, ts.TypeFlags.String)) {
    return true;
  }
  if (isTypeFlagSet(type, ts.TypeFlags.Never)) {
    return false;
  }
  if (isTypeFlagSet(type, ts.TypeFlags.Number)) {
    // TypeScript's `isValidNumberString`
    return text !== '' && Number.isFinite(Number(text));
  }
  if (type.isStringLiteral()) {
    return text === type.value;
  }
  if (isTypeFlagSet(type, ts.TypeFlags.TemplateLiteral)) {
    return matchesTemplate(text, /** @type {ts.TemplateLiteralType} */ (type));
  }
  return undefined;
}

/**
 * Whether a string matches a template literal type such as `` `data-${string}` ``. Mirrors TypeScript's
 * `inferTypesFromTemplateLiteralType` for a string literal source: each placeholder takes the shortest match up to
 * the next text, or a single character before an adjacent placeholder.
 * @param {string} text
 * @param {ts.TemplateLiteralType} type
 * @returns {boolean | undefined}
 */
function matchesTemplate(text, type) {
  const { texts, types } = type;
  const last = texts.length - 1;
  const prefix = texts[0];
  const suffix = texts[last];
  if (text.length < prefix.length + suffix.length || !text.startsWith(prefix) || !text.endsWith(suffix)) {
    return false;
  }
  const end = text.length - suffix.length;
  /** @type {string[]} */
  const matches = [];
  let pos = prefix.length;
  for (let i = 1; i < last; i++) {
    const delimiter = texts[i];
    let next;
    if (delimiter.length > 0) {
      next = text.slice(0, end).indexOf(delimiter, pos);
      if (next < 0) {
        return false;
      }
    } else if (pos < end) {
      next = pos + 1;
    } else {
      return false;
    }
    matches.push(text.slice(pos, next));
    pos = next + delimiter.length;
  }
  matches.push(text.slice(pos, end));
  /** @type {(boolean | undefined)[]} */
  const results = matches.map((match, i) => matchesPlaceholder(match, types[i]));
  return results.includes(false) ? false : results.includes(undefined) ? undefined : true;
}

/**
 * @param {(boolean | undefined)[]} results
 * @returns {boolean | undefined} true when any result is true, undefined when any may be, false otherwise
 */
function someMatch(results) {
  return results.includes(true) ? true : results.includes(undefined) ? undefined : false;
}

/**
 * Whether the property name `name` is a key of `keyType`, as TypeScript decides it for index signatures and
 * computed keys: `string` and matching pattern types (template literals) accept it, and `number` accepts canonical
 * numeric names (`'0'`, `'1.5'`). This avoids `TypeChecker.getStringLiteralType`, which TypeScript 5.0 does not have.
 * @param {string} name
 * @param {ts.Type} keyType
 * @returns {boolean | undefined} undefined when the key type is not one this rule can decide, such as `any` or
 * `Uppercase<string>`
 */
function isKeyOfType(name, keyType) {
  if (keyType.isUnion()) {
    return someMatch(keyType.types.map(constituent => isKeyOfType(name, constituent)));
  }
  if (isTypeFlagSet(keyType, ts.TypeFlags.String)) {
    return true;
  }
  if (isTypeFlagSet(keyType, ts.TypeFlags.Number)) {
    return isNumericName(name);
  }
  if (keyType.isStringLiteral() || keyType.isNumberLiteral()) {
    return String(keyType.value) === name;
  }
  if (isTypeFlagSet(keyType, ts.TypeFlags.TemplateLiteral)) {
    return matchesTemplate(name, /** @type {ts.TemplateLiteralType} */ (keyType));
  }
  if (
    isTypeFlagSet(keyType, ts.TypeFlags.ESSymbolLike) ||
    isTypeFlagSet(keyType, ts.TypeFlags.Never) ||
    isTypeFlagSet(keyType, ts.TypeFlags.BooleanLike) ||
    isTypeFlagSet(keyType, ts.TypeFlags.VoidLike) ||
    isTypeFlagSet(keyType, ts.TypeFlags.Null)
  ) {
    return false;
  }
  return undefined;
}

/**
 * Values of TypeScript's internal `TypeMapKind` enum, which is not part of its public declarations. They are looked up
 * by name at runtime, as their values differ between TypeScript versions; a kind that is missing never matches, so
 * its mappers are treated as not resolvable.
 * @type {{ Simple?: number, Array?: number, Composite?: number, Merged?: number }}
 */
const TYPE_MAP_KIND = (() => {
  const kinds = /** @type {{ TypeMapKind?: Record<string, unknown> }} */ (/** @type {unknown} */ (ts)).TypeMapKind;
  /** @param {string} name */
  const get = name => (typeof kinds?.[name] === 'number' ? /** @type {number} */ (kinds[name]) : undefined);
  return { Simple: get('Simple'), Array: get('Array'), Composite: get('Composite'), Merged: get('Merged') };
})();

/**
 * Whether a node is in an ambient context: a declaration file, or within a `declare` declaration (such as a
 * `declare class`, `declare namespace` or `declare global`).
 * @param {ts.Node} node
 */
function isInAmbientContext(node) {
  if (node.getSourceFile().isDeclarationFile) {
    return true;
  }
  for (let current = node.parent; current; current = current.parent) {
    if (
      ts.canHaveModifiers(current) &&
      (ts.getModifiers(current) ?? []).some(modifier => modifier.kind === ts.SyntaxKind.DeclareKeyword)
    ) {
      return true;
    }
  }
  return false;
}

/** @param {ts.Symbol} symbol */
function isOptional(symbol) {
  // eslint-disable-next-line no-bitwise
  return (symbol.getFlags() & ts.SymbolFlags.Optional) !== 0;
}

/** @param {ts.Type} type */
function isMappedType(type) {
  const { objectFlags } = /** @type {ts.ObjectType} */ (type);
  // eslint-disable-next-line no-bitwise
  return isTypeFlagSet(type, ts.TypeFlags.Object) && (objectFlags & ts.ObjectFlags.Mapped) !== 0;
}

module.exports = createRule({
  name: 'no-custom-props-in-intrinsic-slot',
  defaultOptions: [],
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow spreading props that are not valid attributes of the intrinsic element, or props of the component element type, into a `slot.always` / `slot.optional` call',
    },
    messages: {
      customProps:
        '{{names}} {{verb}} not valid on <{{tags}}> but {{verb}} spread into the slot, so React renders {{pronoun}} as DOM attributes. Destructure {{pronoun}} before spreading.',
      customComponentProps:
        '{{names}} {{verb}} not valid props of <{{tags}}> but {{verb}} spread into the slot, so the component can pass {{pronoun}} on to the DOM. Destructure {{pronoun}} before spreading.',
    },
    schema: [],
  },
  create(context) {
    const { esTreeNodeToTSNodeMap, program } = ESLintUtils.getParserServices(context);
    const { sourceCode } = context;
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
      return type && isKeyOfType(name, type) === false ? false : undefined;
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
        const later = getSpreadValues(getType(property.argument), name, location, property.argument);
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
     * @param {ts.Type} propsType the props type of a component
     * @returns {((name: string) => boolean) | undefined} whether the component accepts a prop name, or undefined when
     * the props type is unknown (`any`, `unknown`) or its keys depend on unresolved type parameters
     */
    function getPropsAcceptor(propsType) {
      if (keysDependOnTypeParameters(propsType)) {
        return undefined;
      }
      /** @type {Set<string>} */
      const names = new Set();
      /** @type {ts.Type[]} */
      const indexKeyTypes = [];
      for (const constituent of getConstituents(propsType)) {
        if (isUnknownType(constituent)) {
          return undefined;
        }
        if (isPrimitive(constituent)) {
          continue;
        }
        const apparent = typeChecker.getApparentType(constituent);
        typeChecker.getPropertiesOfType(apparent).forEach(prop => names.add(prop.name));
        typeChecker.getIndexInfosOfType(apparent).forEach(info => indexKeyTypes.push(info.keyType));
      }
      // An index signature whose key type this rule cannot decide may accept the prop.
      return name => names.has(name) || indexKeyTypes.some(keyType => isKeyOfType(name, keyType) !== false);
    }

    /**
     * Whether a key type may depend on unresolved type parameters: it is or contains an instantiable type (a type
     * parameter, `keyof`, indexed access, conditional type...), other than a template literal or string mapping of
     * resolved types (such as `` `data-${string}` ``).
     * @param {ts.Type} type
     * @returns {boolean}
     */
    function containsTypeVariables(type) {
      if (type.isUnionOrIntersection()) {
        return type.types.some(containsTypeVariables);
      }
      if (isTypeFlagSet(type, ts.TypeFlags.TemplateLiteral)) {
        return /** @type {ts.TemplateLiteralType} */ (type).types.some(containsTypeVariables);
      }
      if (isTypeFlagSet(type, ts.TypeFlags.StringMapping)) {
        return containsTypeVariables(/** @type {ts.StringMappingType} */ (type).type);
      }
      if (isTypeFlagSet(type, ts.TypeFlags.IndexedAccess)) {
        const { objectType, indexType } = /** @type {ts.IndexedAccessType} */ (type);
        return containsTypeVariables(objectType) || containsTypeVariables(indexType);
      }
      if (isTypeFlagSet(type, ts.TypeFlags.Index)) {
        return containsTypeVariables(/** @type {ts.IndexType} */ (type).type);
      }
      return isTypeFlagSet(type, ts.TypeFlags.Instantiable);
    }

    /**
     * The type an instantiated type's mapper gives a type parameter declared outside of it, following the simple,
     * array, composite and merged mappers TypeScript builds for type arguments.
     * @param {ts.Type} type a type parameter
     * @param {TypeMapper | undefined} mapper
     * @returns {ts.Type | undefined} undefined when the mapper cannot be followed without instantiating types
     */
    function mapTypeParameter(type, mapper) {
      if (!mapper) {
        return type;
      }
      const { kind } = mapper;
      if (typeof kind !== 'number') {
        return undefined;
      }
      if (kind === TYPE_MAP_KIND.Simple) {
        return type === mapper.source ? mapper.target : type;
      }
      if (kind === TYPE_MAP_KIND.Array) {
        const index = mapper.sources?.indexOf(type) ?? -1;
        return index < 0 ? type : mapper.targets?.[index];
      }
      if (kind === TYPE_MAP_KIND.Composite || kind === TYPE_MAP_KIND.Merged) {
        const mapped = mapTypeParameter(type, mapper.mapper1);
        if (!mapped) {
          return undefined;
        }
        // A composite mapper instantiates the result of its first mapper with its second one.
        if (mapped === type || kind === TYPE_MAP_KIND.Merged || mapped.isTypeParameter()) {
          return mapTypeParameter(mapped, mapper.mapper2);
        }
        return containsTypeVariables(mapped) ? undefined : mapped;
      }
      return undefined;
    }

    /**
     * @param {ts.Node} node
     * @param {ts.Node} container
     */
    const isWithin = (node, container) =>
      node.getSourceFile() === container.getSourceFile() && node.pos >= container.pos && node.end <= container.end;

    /**
     * Whether the `as` clause of a mapped type may give keys that depend on unresolved type parameters. The clause is
     * instantiated with every concrete key, so the mapped type's own key parameter (and type parameters declared in
     * the mapped type, such as `infer` ones) are bound; other type parameters it references are resolved through the
     * mapper of an instantiated mapped type (`Prefix<{ id: string }>`) and are unresolved otherwise. References to
     * local type aliases and interfaces of a generic scope, `typeof` and `this` types are conservatively unresolved.
     * @param {ts.TypeNode} nameType
     * @param {ts.MappedTypeNode} declaration
     * @param {TypeMapper | undefined} mapper
     * @returns {boolean}
     */
    function nameTypeDependsOnTypeParameters(nameType, declaration, mapper) {
      /**
       * @param {ts.Node} node
       * @returns {boolean}
       */
      const visit = node => {
        if (ts.isTypeQueryNode(node) || ts.isThisTypeNode(node)) {
          return true;
        }
        if (ts.isTypeReferenceNode(node) || ts.isExpressionWithTypeArguments(node)) {
          const name = ts.isTypeReferenceNode(node) ? node.typeName : node.expression;
          let symbol = typeChecker.getSymbolAtLocation(name);
          // eslint-disable-next-line no-bitwise
          if (symbol && (symbol.getFlags() & ts.SymbolFlags.Alias) !== 0) {
            symbol = typeChecker.getAliasedSymbol(symbol);
          }
          if (!symbol) {
            return true;
          }
          // eslint-disable-next-line no-bitwise
          if ((symbol.getFlags() & ts.SymbolFlags.TypeParameter) !== 0) {
            const declarations = symbol.declarations ?? [];
            if (declarations.length > 0 && declarations.every(d => isWithin(d, declaration))) {
              return ts.forEachChild(node, visit) ?? false;
            }
            const resolved = mapTypeParameter(typeChecker.getDeclaredTypeOfSymbol(symbol), mapper);
            if (!resolved || containsTypeVariables(resolved)) {
              return true;
            }
          } else if (
            (symbol.declarations ?? []).some(d => {
              for (let parent = d.parent; parent; parent = parent.parent) {
                if (ts.isFunctionLike(parent) || ts.isClassLike(parent)) {
                  return true;
                }
              }
              return false;
            })
          ) {
            // A local type can reference type parameters of its enclosing scope without naming them here.
            return true;
          }
        }
        return ts.forEachChild(node, visit) ?? false;
      };
      return visit(nameType);
    }

    /**
     * Conservatively whether the keys of a props type may depend on unresolved type parameters, wherever they are
     * declared (on the component signature, or on an enclosing function or class): the type is or intersects an
     * instantiable type (a type parameter, indexed access, conditional type...), or is a mapped type whose keys are
     * not resolved. Interfaces, classes and object literal types have the same keys for every type argument.
     * @param {ts.Type} type
     * @returns {boolean}
     */
    function keysDependOnTypeParameters(type) {
      if (isTypeFlagSet(type, ts.TypeFlags.Instantiable)) {
        return true;
      }
      if (type.isUnionOrIntersection()) {
        return type.types.some(keysDependOnTypeParameters);
      }
      if (isMappedType(type)) {
        // Resolving the members computes the mapped type's key constraint and `as` clause types.
        typeChecker.getPropertiesOfType(type);
        const mapped = /** @type {ts.ObjectType & MappedTypeInternals} */ (type);
        if (!mapped.constraintType || !mapped.declaration || containsTypeVariables(mapped.constraintType)) {
          return true;
        }
        const { nameType } = mapped.declaration;
        return !!nameType && nameTypeDependsOnTypeParameters(nameType, mapped.declaration, mapped.mapper);
      }
      return false;
    }

    /**
     * Internal fields of TypeScript's `MappedType`: the constraint type is set once its members are resolved, and the
     * mapper is set on an instantiation of a mapped type declared in a generic scope.
     * @typedef {{
     *   declaration?: ts.MappedTypeNode,
     *   constraintType?: ts.Type,
     *   mapper?: TypeMapper,
     * }} MappedTypeInternals
     */

    /**
     * Internal shape of TypeScript's `TypeMapper`; `kind` is a member of the internal `TypeMapKind` enum.
     * @typedef {{
     *   kind: number,
     *   source?: ts.Type,
     *   target?: ts.Type,
     *   sources?: readonly ts.Type[],
     *   targets?: readonly ts.Type[],
     *   mapper1?: TypeMapper,
     *   mapper2?: TypeMapper,
     * }} TypeMapper
     */

    /**
     * The type of the first positional argument a function component takes for its first parameter: the parameter
     * type, or for a rest parameter (`...[props]: [Props]`) the first element of its tuple or array type.
     * @param {ts.Symbol} parameter the first parameter of a call signature
     * @param {ts.Node} location
     * @returns {ts.Type | undefined} undefined when a rest parameter's first element is not known
     */
    function getFirstArgumentType(parameter, location) {
      const type = typeChecker.getTypeOfSymbolAtLocation(parameter, location);
      const declaration = parameter.valueDeclaration;
      if (!declaration || !ts.isParameter(declaration) || !declaration.dotDotDotToken) {
        return type;
      }
      if (typeChecker.isArrayType(type)) {
        return typeChecker.getTypeArguments(/** @type {ts.TypeReference} */ (type))[0];
      }
      if (typeChecker.isTupleType(type)) {
        const reference = /** @type {ts.TypeReference} */ (type);
        const { elementFlags } = /** @type {ts.TupleType} */ (reference.target);
        // eslint-disable-next-line no-bitwise
        if (elementFlags.length > 0 && (elementFlags[0] & ts.ElementFlags.Fixed) !== 0) {
          return typeChecker.getTypeArguments(reference)[0];
        }
      }
      return undefined;
    }

    /**
     * Function components take their props as the first parameter of a call signature. Class components take them from
     * the `props` property of the instance type, like TypeScript's `JSX.ElementAttributesProperty`, whatever the
     * constructor parameters are. A prop is accepted when any signature accepts it.
     * @param {ts.Type} type a non-string element type
     * @param {ts.Node} location
     * @returns {((name: string) => boolean) | undefined} whether the component accepts a prop name, or undefined when
     * the type is not a component or its props type is unknown
     */
    function getComponentAcceptor(type, location) {
      const callSignatures = typeChecker.getSignaturesOfType(type, ts.SignatureKind.Call);
      const constructSignatures = typeChecker.getSignaturesOfType(type, ts.SignatureKind.Construct);
      if (callSignatures.length === 0 && constructSignatures.length === 0) {
        return undefined;
      }
      /** @type {ts.Type[]} */
      const propsTypes = [];
      for (const signature of callSignatures) {
        const [propsParameter] = signature.getParameters();
        if (propsParameter) {
          const propsType = getFirstArgumentType(propsParameter, location);
          if (!propsType) {
            return undefined;
          }
          propsTypes.push(propsType);
        }
      }
      for (const signature of constructSignatures) {
        const propsProperty = typeChecker.getPropertyOfType(signature.getReturnType(), 'props');
        if (!propsProperty) {
          return undefined;
        }
        propsTypes.push(typeChecker.getTypeOfSymbolAtLocation(propsProperty, location));
      }
      /** @type {((name: string) => boolean)[]} */
      const acceptors = [];
      for (const propsType of propsTypes) {
        const acceptor = getPropsAcceptor(propsType);
        if (!acceptor) {
          return undefined;
        }
        acceptors.push(acceptor);
      }
      return name => acceptors.some(accepts => accepts(name));
    }

    /**
     * @typedef {{ label: string, accepts: (name: string) => boolean }} ComponentRoot
     */

    /**
     * Whether a reference in an option value has a declared type with unresolved type variables. Checking a reference
     * in a context that is not generic substitutes the constraint of a type parameter with a union constraint (such as
     * `C extends React.ComponentType<P>`), so its checked type does not show it.
     * @param {TSESTree.Node} node
     * @returns {boolean}
     */
    function referencesUnresolvedType(node) {
      switch (node.type) {
        case AST_NODE_TYPES.ConditionalExpression:
          return referencesUnresolvedType(node.consequent) || referencesUnresolvedType(node.alternate);
        case AST_NODE_TYPES.LogicalExpression:
          return referencesUnresolvedType(node.left) || referencesUnresolvedType(node.right);
        case AST_NODE_TYPES.Identifier:
        case AST_NODE_TYPES.MemberExpression: {
          const tsNode = esTreeNodeToTSNodeMap.get(node);
          let symbol =
            tsNode.parent && ts.isShorthandPropertyAssignment(tsNode.parent)
              ? typeChecker.getShorthandAssignmentValueSymbol(tsNode.parent)
              : typeChecker.getSymbolAtLocation(ts.isPropertyAccessExpression(tsNode) ? tsNode.name : tsNode);
          // eslint-disable-next-line no-bitwise
          if (symbol && (symbol.getFlags() & ts.SymbolFlags.Alias) !== 0) {
            symbol = typeChecker.getAliasedSymbol(symbol);
          }
          return symbol !== undefined && containsTypeVariables(typeChecker.getTypeOfSymbol(symbol));
        }
        default:
          return false;
      }
    }

    /**
     * Splits the possible element types of a slot into intrinsic tags and components.
     * @param {OptionSource[]} sources
     * @param {ts.Node} location
     * @returns {{ tags: Set<string>, components: ComponentRoot[] } | undefined} undefined when an element type is
     * neither a string literal nor a component with a known props type
     */
    function getElementTypes(sources, location) {
      /** @type {Set<string>} */
      const tags = new Set();
      /** @type {ComponentRoot[]} */
      const components = [];
      for (const source of sources) {
        const type = getSourceType(source);
        if (!type || ('node' in source && referencesUnresolvedType(source.node))) {
          return undefined;
        }
        const constituents = getConstituents(type);
        for (const constituent of constituents) {
          if (constituent.isStringLiteral()) {
            tags.add(constituent.value);
            continue;
          }
          // An unresolved element type (`C extends React.ComponentType<P>`) exposes the signatures of its constraint,
          // but the component it is instantiated with may accept more props.
          if (containsTypeVariables(constituent)) {
            return undefined;
          }
          const accepts = getComponentAcceptor(constituent, location);
          if (!accepts) {
            return undefined;
          }
          const label =
            'node' in source && constituents.length === 1
              ? sourceCode.getText(source.node)
              : typeChecker.typeToString(constituent);
          components.push({ label, accepts });
        }
      }
      return tags.size > 0 || components.length > 0 ? { tags, components } : undefined;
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
        !isInAmbientContext(declaration) &&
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
     * @returns {ts.Type | null | undefined} the value type of an index signature that applies to the key `name`,
     * undefined when none does, or null when an index signature whose key type this rule cannot decide may apply
     */
    function getIndexType(type, name) {
      const matches = typeChecker.getIndexInfosOfType(type).map(info => ({
        info,
        match: isKeyOfType(name, info.keyType),
      }));
      const found = matches.find(({ match }) => match === true);
      if (found) {
        return found.info.type;
      }
      return matches.some(({ match }) => match === undefined) ? null : undefined;
    }

    /**
     * What spreading a value of `type` does to the property `name`.
     * @param {ts.Type | undefined} type
     * @param {string} name
     * @param {ts.Node} location
     * @param {TSESTree.Expression} [argument] the spread argument, to recognize the object rest of a React portal
     * @returns {{ types: ts.Type[], keepsEarlier: boolean } | undefined} the possible types the spread gives `name`,
     * and whether it may leave the earlier value in place (a primitive, or a missing, optional or index signature
     * property); undefined when the spread type is unknown, or an index signature whose key type this rule cannot
     * decide may set `name`
     */
    function getSpreadValues(type, name, location, argument) {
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
        const prop =
          property && isSpreadable(property) && !isPortalPhantomField(property, constituent, location, argument)
            ? property
            : undefined;
        const propType = prop ? getSpreadPropertyType(prop, location) : getIndexType(apparent, name);
        if (propType === null) {
          return undefined;
        }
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
     * Whether `type` is `React.ReactElement` (or an alias of it, like Fluent's `JSXElement`, or an interface extending
     * it, like `JSX.Element`), or an intersection with one. `ReactPortal` is declared to extend `ReactElement`, but a
     * portal's `$$typeof` is not a valid element's, so `resolveShorthand` does not normalize it and it is not one.
     * @param {ts.Type} type
     * @returns {boolean}
     */
    function isReactElementType(type) {
      return getReactElementKind(type, new Set()) === 'element';
    }

    /**
     * @param {(ElementKind | undefined)[]} kinds
     * @returns {ElementKind | undefined} a portal when any kind is one, as it is never a valid element
     */
    const combineElementKinds = kinds =>
      kinds.includes('portal') ? 'portal' : kinds.includes('element') ? 'element' : undefined;

    /**
     * Whether `type` is (or extends, or intersects) `React.ReactPortal` or else `React.ReactElement`. Both the alias
     * symbol and the underlying symbol are inspected, since an alias of an instantiated `ReactElement` may carry the
     * alias's own name, and the base types of an instantiated generic interface are those of its target.
     * @typedef {'element' | 'portal'} ElementKind
     * @param {ts.Type} type
     * @param {Set<ts.Type>} visiting the types on the current path, to stop at recursive base types
     * @returns {ElementKind | undefined}
     */
    function getReactElementKind(type, visiting) {
      if (visiting.has(type)) {
        return undefined;
      }
      visiting.add(type);
      try {
        if (type.isIntersection()) {
          return combineElementKinds(type.types.map(constituent => getReactElementKind(constituent, visiting)));
        }
        const names = [type.aliasSymbol?.name, type.getSymbol()?.name];
        if (names.includes('ReactPortal')) {
          return 'portal';
        }
        if (names.includes('ReactElement')) {
          return 'element';
        }
        const { objectFlags = 0 } = /** @type {Partial<ts.ObjectType>} */ (type);
        // eslint-disable-next-line no-bitwise
        const isReference = isTypeFlagSet(type, ts.TypeFlags.Object) && (objectFlags & ts.ObjectFlags.Reference) !== 0;
        const declared = isReference ? /** @type {ts.TypeReference} */ (type).target : type;
        if (!declared.isClassOrInterface()) {
          return undefined;
        }
        return combineElementKinds(
          (typeChecker.getBaseTypes(declared) ?? []).map(base => getReactElementKind(base, visiting)),
        );
      } finally {
        visiting.delete(type);
      }
    }

    /**
     * Whether a spread argument is a React element, or the object rest of one, so it copies a React element's
     * `$$typeof`.
     * @param {TSESTree.Expression} argument
     */
    function isReactElementSpread(argument) {
      const spreadType = getType(argument);
      return (
        (spreadType !== undefined && getConstituents(spreadType).every(isReactElementType)) ||
        (argument.type === AST_NODE_TYPES.Identifier &&
          isRestOfKind(argument, constituents => constituents.every(isReactElementType), true))
      );
    }

    /**
     * @param {ts.Type} type
     * @returns {boolean} whether `type` is (or extends, or intersects) `React.ReactPortal`
     */
    const isReactPortalType = type => getReactElementKind(type, new Set()) === 'portal';

    /**
     * Whether a spread argument may be a React portal, or the object rest of one, so it may copy a portal's
     * `$$typeof`, which `ReactPortal` does not declare.
     * @param {TSESTree.Expression} argument
     */
    function mayBeReactPortalSpread(argument) {
      const spreadType = getType(argument);
      return (
        (spreadType !== undefined && getConstituents(spreadType).some(isReactPortalType)) ||
        (argument.type === AST_NODE_TYPES.Identifier &&
          isRestOfKind(argument, constituents => constituents.some(isReactPortalType), false))
      );
    }

    /**
     * @param {ts.Symbol} prop
     * @returns {boolean} whether `prop` is `type` or `props` declared only by `ReactElement`
     */
    function isReactElementPhantomCandidate(prop) {
      const declarations = prop.declarations ?? [];
      return (
        (prop.name === 'type' || prop.name === 'props') &&
        declarations.length > 0 &&
        declarations.every(
          declaration =>
            ts.isInterfaceDeclaration(declaration.parent) && declaration.parent.name.text === 'ReactElement',
        )
      );
    }

    /**
     * @param {ts.Symbol} a
     * @param {ts.Symbol} b
     * @returns {boolean} whether both symbols are the same property, or may be: object rest copies a source property's
     * symbol (or, for a readonly one, its declarations), so a rest property shares its source's declarations
     */
    function maySharePropertyDeclarations(a, b) {
      if (a === b) {
        return true;
      }
      const declarationsA = a.declarations ?? [];
      const declarationsB = b.declarations ?? [];
      if (declarationsA.length === 0 || declarationsB.length === 0) {
        return true;
      }
      return (
        declarationsA.length === declarationsB.length &&
        declarationsA.every(declaration => declarationsB.includes(declaration))
      );
    }

    /**
     * The source constituents an object rest type constituent may be the rest of. Object rest of a union is the union
     * of each constituent's rest, so a narrowed rest binding keeps only the rests of the reachable source branches.
     * @param {ts.Type} constituent a constituent of the (possibly narrowed) rest binding's type
     * @param {TSESTree.ObjectPattern} pattern the object pattern whose rest element binds it
     * @returns {ts.Type[] | undefined} the matching source constituents, or undefined when the source type is unknown
     */
    function getRestSources(constituent, pattern) {
      const sourceType = getType(pattern);
      if (sourceType === undefined || isUnknownType(sourceType)) {
        return undefined;
      }
      const restProps = typeChecker.getPropertiesOfType(typeChecker.getApparentType(constituent));
      return getSpreadConstituents(sourceType).filter(source => {
        const apparent = typeChecker.getApparentType(source);
        return restProps.every(restProp => {
          const sourceProp = typeChecker.getPropertyOfType(apparent, restProp.name);
          return (
            sourceProp !== undefined &&
            maySharePropertyDeclarations(restProp, sourceProp) &&
            mayHaveSamePropertyType(restProp, sourceProp)
          );
        });
      });
    }

    /**
     * Properties of different instantiations of a generic type (like `kind` of `Tagged<'portal'>` and
     * `Tagged<'element'>`) share their declarations, so their instantiated types are compared too: a rest property
     * cannot have been copied from a source property only when their types provably share no value. That is only
     * decided for finite unions of literal (unit) types; any other type, including one that involves type variables,
     * may overlap, so a source is never excluded on account of it. Assignability is not enough: `'portal' | 'both'`
     * and `'both' | 'element'` are assignable in neither direction, yet both may be `'both'`.
     * @param {ts.Symbol} restProp
     * @param {ts.Symbol} sourceProp
     */
    function mayHaveSamePropertyType(restProp, sourceProp) {
      // both may be missing, whatever their declared types
      if (restProp === sourceProp || (isOptional(restProp) && isOptional(sourceProp))) {
        return true;
      }
      const restValues = getUnitValueKeys(typeChecker.getTypeOfSymbol(restProp));
      const sourceValues = getUnitValueKeys(typeChecker.getTypeOfSymbol(sourceProp));
      if (restValues === undefined || sourceValues === undefined) {
        return true;
      }
      for (const value of restValues) {
        if (sourceValues.has(value)) {
          return true;
        }
      }
      return false;
    }

    /**
     * @param {ts.Type} type
     * @returns {Set<string> | undefined} a key for each value of a finite union of literal types, or undefined when
     * the type is not one (so its values cannot be enumerated). Enum members are keyed by their value, so members of
     * different enums with the same value are treated as possibly equal.
     */
    function getUnitValueKeys(type) {
      /** @type {Set<string>} */
      const keys = new Set();
      for (const constituent of type.isUnion() ? type.types : [type]) {
        if (constituent.isStringLiteral()) {
          keys.add(`string:${constituent.value}`);
        } else if (constituent.isNumberLiteral()) {
          keys.add(`number:${constituent.value}`);
        } else if (isTypeFlagSet(constituent, ts.TypeFlags.BigIntLiteral)) {
          const { negative, base10Value } = /** @type {ts.BigIntLiteralType} */ (constituent).value;
          keys.add(`bigint:${negative && base10Value !== '0' ? '-' : ''}${base10Value}`);
        } else if (isTypeFlagSet(constituent, ts.TypeFlags.BooleanLiteral)) {
          keys.add(`boolean:${typeChecker.typeToString(constituent)}`);
        } else if (isTypeFlagSet(constituent, ts.TypeFlags.Undefined)) {
          // only `undefined` itself: `void` is not enumerable, as a `() => void` may return any value
          keys.add('undefined');
        } else if (isTypeFlagSet(constituent, ts.TypeFlags.Null)) {
          keys.add('null');
        } else {
          return undefined;
        }
      }
      return keys;
    }

    /**
     * `ReactPortal` inherits `type` and `props` from `ReactElement`, but `createPortal` never sets them, so a spread
     * portal (or the object rest of one, even one that destructures `$$typeof`) does not copy them. For an object rest
     * of a union, each constituent of the rest binding's actual (possibly narrowed) type is matched to the source
     * branches it may be the rest of, and the field is skipped only when every matching branch that sets it is a portal
     * that inherits it from `ReactElement`. A branch whose field is always `never`, `undefined` or `null` sets nothing.
     * A matching branch of a source that is itself an object rest binding (`const { tracking, ...second } = first`) is
     * matched in turn to the branches of that binding's source, so narrowing the last rest narrows the whole chain.
     * A rest binding reassigned to a copy of itself that keeps its `$$typeof` and sets nothing else that may be the
     * field (`rest = { ...rest, children }`) still lacks it.
     * @param {ts.Symbol} prop
     * @param {ts.Type} constituent the spread type constituent that has `prop`
     * @param {ts.Node} location
     * @param {TSESTree.Expression} [argument] the spread argument
     */
    function isPortalPhantomField(prop, constituent, location, argument) {
      if (!isReactElementPhantomCandidate(prop)) {
        return false;
      }
      if (isReactPortalType(constituent)) {
        return true;
      }
      return (
        argument?.type === AST_NODE_TYPES.Identifier &&
        isRestPortalPhantomField(prop, constituent, argument, location, new Set())
      );
    }

    /**
     * @param {ts.Symbol} prop
     * @param {ts.Type} constituent a constituent the object rest binding may hold at the use, that has `prop`
     * @param {TSESTree.Identifier} use a reference to an object rest binding
     * @param {ts.Node} location
     * @param {Set<TSESLint.Scope.Variable>} visiting the bindings being followed, to stop at a cycle
     * @returns {boolean} whether every source branch the constituent may be the rest of, and that sets `prop`, is a
     * portal (or the object rest of one) that inherits it from `ReactElement`
     */
    function isRestPortalPhantomField(prop, constituent, use, location, visiting) {
      const variable = findVariable(use);
      if (variable === null || visiting.has(variable) || mayBeWrittenBefore(variable, use, true, prop.name)) {
        return false;
      }
      const patterns = getVariableRestPatterns(variable);
      visiting.add(variable);
      try {
        return (
          patterns.length > 0 &&
          patterns.every(pattern => {
            const sources = getRestSources(constituent, pattern);
            if (sources === undefined) {
              return false;
            }
            const sourceBinding = getRestSourceBinding(pattern);
            let suppliedByPortal = false;
            for (const source of sources) {
              const sourceProp = typeChecker.getPropertyOfType(typeChecker.getApparentType(source), prop.name);
              if (!sourceProp || !isSpreadable(sourceProp) || isNeverSet(sourceProp, location)) {
                continue;
              }
              if (!isReactElementPhantomCandidate(sourceProp)) {
                return false;
              }
              if (
                !isReactPortalType(source) &&
                (sourceBinding === undefined ||
                  !isRestPortalPhantomField(sourceProp, source, sourceBinding, location, visiting))
              ) {
                return false;
              }
              suppliedByPortal = true;
            }
            return suppliedByPortal;
          })
        );
      } finally {
        visiting.delete(variable);
      }
    }

    /**
     * `resolveShorthand` wraps iterable values and React elements as `{ children: value }`, so their own fields are
     * not rendered as attributes. Object spread copies `Symbol.iterator` and `$$typeof`, so a value is normalized when
     * its type always has an iterator, or it spreads a React element (or the object rest of one) whose `$$typeof` no
     * later entry may replace. Other objects with a symbol `$$typeof`, such as `memo` and `forwardRef` components, are
     * not valid elements, so only React element types are evidence of one.
     * @param {TSESTree.ObjectExpression} value
     * @param {ts.Type | undefined} type the type of the slot value argument
     * @param {ts.Node} location
     */
    function isNormalizedToChildren(value, type, location) {
      const iterable =
        type !== undefined &&
        getConstituents(type).every(constituent =>
          typeChecker
            .getPropertiesOfType(typeChecker.getApparentType(constituent))
            .some(prop => !isOptional(prop) && String(prop.escapedName).startsWith('__@iterator@')),
        );
      return (
        iterable ||
        value.properties.some(
          (property, index) =>
            property.type === AST_NODE_TYPES.SpreadElement &&
            isReactElementSpread(property.argument) &&
            !value.properties.slice(index + 1).some(later => mayReplaceElementMarker(later, location)),
        )
      );
    }

    /**
     * Whether an entry may replace the `$$typeof` of a React element, so the merged value is no longer one. Spreads of
     * another React element keep it one, and spreads of unknown types are assumed not to replace it. A spread portal
     * (or the object rest of one) copies its own `$$typeof` though `ReactPortal` does not declare it. Any other entry
     * that sets `$$typeof`, even to a symbol, may set a marker that is not a React element's (such as `memo`'s), and so
     * may a computed key that is not known to differ from `$$typeof`.
     * @param {TSESTree.ObjectLiteralElement} property
     * @param {ts.Node} location
     */
    function mayReplaceElementMarker(property, location) {
      if (property.type === AST_NODE_TYPES.Property) {
        return isKey(property, '$$typeof') !== false;
      }
      if (isReactElementSpread(property.argument)) {
        return false;
      }
      if (mayBeReactPortalSpread(property.argument)) {
        return true;
      }
      const spread = getSpreadValues(getType(property.argument), '$$typeof', location);
      return spread !== undefined && spread.types.length > 0;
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

    /**
     * @param {TSESTree.Identifier} identifier
     * @returns {TSESTree.ObjectPattern[]} the object patterns whose rest element binds the identifier, or an empty
     * array when some definition is not an object rest binding
     */
    function getRestPatterns(identifier) {
      return getVariableRestPatterns(findVariable(identifier));
    }

    /** @param {TSESTree.Identifier} identifier */
    const findVariable = identifier => ASTUtils.findVariable(sourceCode.getScope(identifier), identifier);

    /**
     * Whether the variable may be written, other than by its declarations' initializers, before the use reads it, so
     * the value it reads may not come from them. Writes are not followed through control flow: a write is ignored only
     * when it comes after the use in straight-line code of the function that declares the variable. A write in
     * another function (such as a callback) or in a loop around the use may run before it, so it counts when the
     * value must definitely come from the initializers. When the value only possibly does, a write counts only when it
     * always runs before the use (see `isStraightLineBefore`), as the value from the initializer may still reach the
     * use otherwise, and does not keep the marker of the value it replaces (see `keepsOwnMarker`). When the value
     * must definitely lack a field the initializers lack, a write that always keeps that field unset counts neither
     * (see `keepsFieldUnset`).
     * @param {TSESLint.Scope.Variable} variable
     * @param {TSESTree.Identifier} use a reference to the variable
     * @param {boolean} definite whether the value must definitely come from the initializers, rather than possibly
     * @param {string} [unsetField] a field the value from the initializers lacks, that writes may keep unset
     */
    const mayBeWrittenBefore = (variable, use, definite, unsetField) =>
      variable.references.some(
        reference =>
          reference.isWrite() &&
          !reference.init &&
          (definite
            ? !isStraightLineAfter(reference, use, variable) &&
              (unsetField === undefined || !keepsFieldUnset(reference, variable, unsetField))
            : isStraightLineBefore(reference, use) && !keepsOwnMarker(reference, variable)),
      );

    /**
     * @param {TSESLint.Scope.Reference} write
     * @returns {TSESTree.Expression | undefined} the value of a plain assignment to the written identifier itself
     * (`rest = value`)
     */
    function getAssignedValue(write) {
      const assignment = write.identifier.parent;
      return assignment?.type === AST_NODE_TYPES.AssignmentExpression &&
        assignment.operator === '=' &&
        assignment.left === write.identifier
        ? assignment.right
        : undefined;
    }

    /**
     * @param {TSESTree.ObjectExpression} object
     * @param {TSESLint.Scope.Variable} variable
     * @returns {TSESTree.SpreadElement[]} the spreads of the variable itself in the object (`{ ...rest, children }`)
     * that no later entry always replaces `$$typeof` of, so the object keeps the `$$typeof` of the variable's value
     */
    function getMarkerKeepingSelfSpreads(object, variable) {
      const location = esTreeNodeToTSNodeMap.get(object);
      return object.properties.filter(
        /** @returns {property is TSESTree.SpreadElement} */
        property =>
          property.type === AST_NODE_TYPES.SpreadElement &&
          property.argument.type === AST_NODE_TYPES.Identifier &&
          findVariable(property.argument) === variable &&
          !isOverriddenAfter(object, property, '$$typeof', location),
      );
    }

    /**
     * @param {TSESTree.Expression} value
     * @param {TSESLint.Scope.Variable} variable
     * @returns {TSESTree.Expression[]} the expressions the value may evaluate to through conditional and logical
     * expressions. The variable's own value is an object, so always truthy and non-null: `rest ? a : b` evaluates to
     * `a`, `rest && a` to `a`, and `rest || a` and `rest ?? a` to the variable itself.
     */
    function getPossibleResults(value, variable) {
      /** @param {TSESTree.Node} node */
      const isSelf = node => node.type === AST_NODE_TYPES.Identifier && findVariable(node) === variable;
      switch (value.type) {
        case AST_NODE_TYPES.ConditionalExpression:
          return isSelf(value.test)
            ? getPossibleResults(value.consequent, variable)
            : [...getPossibleResults(value.consequent, variable), ...getPossibleResults(value.alternate, variable)];
        case AST_NODE_TYPES.LogicalExpression:
          if (isSelf(value.left)) {
            return value.operator === '&&' ? getPossibleResults(value.right, variable) : [value.left];
          }
          return [...getPossibleResults(value.left, variable), ...getPossibleResults(value.right, variable)];
        default:
          return [value];
      }
    }

    /**
     * @param {TSESLint.Scope.Reference} write
     * @param {TSESLint.Scope.Variable} variable
     * @returns {boolean} whether the value the write assigns may keep the `$$typeof` of the value it replaces: the
     * variable itself, or an object that spreads it (`rest = { ...rest, children }`) with no later entry that always
     * replaces `$$typeof`, either directly or as a possible result of a conditional or logical expression
     * (`rest = replace ? plain : rest`, `rest = rest || plain`, but not `rest = rest && plain` or
     * `rest = rest ? plain : rest`, see `getPossibleResults`)
     */
    function keepsOwnMarker(write, variable) {
      const assigned = getAssignedValue(write);
      return (
        assigned !== undefined &&
        getPossibleResults(assigned, variable).some(value =>
          value.type === AST_NODE_TYPES.Identifier
            ? findVariable(value) === variable
            : value.type === AST_NODE_TYPES.ObjectExpression && getMarkerKeepingSelfSpreads(value, variable).length > 0,
        )
      );
    }

    /**
     * Whether the value the write assigns always lacks `field` when the variable's value does: every possible result
     * of it (see `getPossibleResults`) is the variable itself, or an object that spreads it, keeps its `$$typeof` (see
     * `getMarkerKeepingSelfSpreads`), and has no other entry that may set `field` (`rest = { ...rest, children }`,
     * `rest = rest || plain`). The spread types of other entries are not followed back to their own sources, so a
     * spread of an object rest whose type declares `field` may set it.
     * @param {TSESLint.Scope.Reference} write
     * @param {TSESLint.Scope.Variable} variable
     * @param {string} field
     */
    function keepsFieldUnset(write, variable, field) {
      /** @param {TSESTree.Expression} value */
      const lacksField = value => {
        if (value.type === AST_NODE_TYPES.Identifier) {
          return findVariable(value) === variable;
        }
        if (value.type !== AST_NODE_TYPES.ObjectExpression) {
          return false;
        }
        const selfSpreads = getMarkerKeepingSelfSpreads(value, variable);
        const location = esTreeNodeToTSNodeMap.get(value);
        return (
          selfSpreads.length > 0 &&
          value.properties.every(property => {
            if (property.type === AST_NODE_TYPES.Property) {
              return isKey(property, field) === false;
            }
            if (property.argument.type === AST_NODE_TYPES.Identifier && findVariable(property.argument) === variable) {
              return true;
            }
            const spread = getSpreadValues(getType(property.argument), field, location);
            return spread !== undefined && spread.types.length === 0;
          })
        );
      };
      const assigned = getAssignedValue(write);
      return assigned !== undefined && getPossibleResults(assigned, variable).every(lacksField);
    }

    /**
     * @param {TSESLint.Scope.Reference} write
     * @param {TSESTree.Identifier} use
     * @returns {boolean} whether the write is a plain assignment statement (`rest = value`, or a destructuring one) that
     * comes before the statement holding the use in the same block of the same function, so it always runs before the
     * use. A write nested in a condition, loop, or callback, or in a block the use is not in, may not run.
     */
    function isStraightLineBefore(write, use) {
      /** @type {TSESTree.Node} */
      let node = write.identifier;
      while (
        node.parent &&
        (PATTERN_TYPES.has(node.parent.type) ||
          (node.parent.type === AST_NODE_TYPES.Property && node.parent.value === node) ||
          (node.parent.type === AST_NODE_TYPES.AssignmentPattern && node.parent.left === node))
      ) {
        node = node.parent;
      }
      const assignment = node.parent;
      const statement = assignment?.parent;
      if (
        assignment?.type !== AST_NODE_TYPES.AssignmentExpression ||
        assignment.operator !== '=' ||
        assignment.left !== node ||
        statement?.type !== AST_NODE_TYPES.ExpressionStatement ||
        statement.range[1] > use.range[0] ||
        write.from.variableScope !== sourceCode.getScope(use).variableScope
      ) {
        return false;
      }
      const block = statement.parent;
      if (!block || !BLOCK_TYPES.has(block.type)) {
        return false;
      }
      /** @type {TSESTree.Node | undefined} */
      let ancestor = use;
      while (ancestor?.parent && ancestor.parent !== block) {
        ancestor = ancestor.parent;
      }
      return ancestor?.parent === block;
    }

    /**
     * @param {TSESLint.Scope.Reference} write
     * @param {TSESTree.Identifier} use
     * @param {TSESLint.Scope.Variable} variable
     * @returns {boolean} whether the write comes after the use in the same run of the function that declares the
     * variable, and no loop in that function repeats both
     */
    function isStraightLineAfter(write, use, variable) {
      const functionScope = variable.scope.variableScope;
      if (
        write.identifier.range[0] < use.range[1] ||
        write.from.variableScope !== functionScope ||
        sourceCode.getScope(use).variableScope !== functionScope
      ) {
        return false;
      }
      for (let node = use.parent; node !== undefined && node !== functionScope.block; node = node.parent) {
        if (LOOP_TYPES.has(node.type) && node.range[1] >= write.identifier.range[1]) {
          return false;
        }
      }
      return true;
    }

    /**
     * @param {TSESLint.Scope.Variable | null} variable
     * @returns {TSESTree.ObjectPattern[]}
     */
    function getVariableRestPatterns(variable) {
      const definitions = variable?.defs ?? [];
      /** @type {TSESTree.ObjectPattern[]} */
      const patterns = [];
      for (const definition of definitions) {
        const rest = definition.name.parent;
        if (rest?.type !== AST_NODE_TYPES.RestElement || rest.parent?.type !== AST_NODE_TYPES.ObjectPattern) {
          return [];
        }
        patterns.push(rest.parent);
      }
      return patterns;
    }

    /**
     * @param {TSESTree.Identifier} identifier
     * @returns {boolean} whether the identifier refers to a variable or parameter bound by an object rest element
     */
    const isObjectRestBinding = identifier => getRestPatterns(identifier).length > 0;

    /**
     * Object rest copies `$$typeof` from a React element or portal even though neither type declares it, so the rest
     * keeps the source's marker unless the pattern destructures `$$typeof`. A rest definitely keeps it only when every
     * destructured key provably differs from `$$typeof` (a computed key such as `[field]` may be it), and may keep it
     * unless some destructured key definitely is `$$typeof`. The rest of another such rest binding
     * (`const { tracking, ...second } = first`) keeps the marker its source keeps, so a source binding is followed back
     * to its own source, keeping only the source branches the narrowed rest may come from. A binding that may be
     * written before the use may not hold the rest of its source there, so it is of no kind.
     * @param {TSESTree.Identifier} use a reference to an object rest binding
     * @param {(constituents: ts.Type[]) => boolean} test whether the reachable source constituents are of the kind
     * @param {boolean} definite whether the rest must definitely be of the kind, rather than possibly
     * @param {ts.Type[]} [constituents] the constituents the binding may hold at the use, when narrower than its type
     * there (the source branches a later rest in a chain may come from)
     * @param {Set<TSESLint.Scope.Variable>} [visiting] the bindings being followed, to stop at a cycle
     */
    function isRestOfKind(use, test, definite, constituents, visiting = new Set()) {
      const variable = findVariable(use);
      if (variable === null || visiting.has(variable) || mayBeWrittenBefore(variable, use, definite)) {
        return false;
      }
      /** @param {TSESTree.ObjectPattern} pattern */
      const isOfKind = pattern => {
        const removesMarker = pattern.properties.map(property =>
          property.type === AST_NODE_TYPES.Property ? isKey(property, '$$typeof') : false,
        );
        if (definite ? !removesMarker.every(match => match === false) : removesMarker.includes(true)) {
          return false;
        }
        const sources = getReachableRestSources(pattern, constituents ?? getRestConstituents(use));
        if (sources !== undefined && test(sources)) {
          return true;
        }
        const source = getRestSourceBinding(pattern);
        return source !== undefined && isRestOfKind(source, test, definite, sources, visiting);
      };
      visiting.add(variable);
      try {
        const patterns = getVariableRestPatterns(variable);
        return definite ? patterns.length > 0 && patterns.every(isOfKind) : patterns.some(isOfKind);
      } finally {
        visiting.delete(variable);
      }
    }

    /**
     * @param {TSESTree.ObjectPattern} pattern
     * @returns {TSESTree.Identifier | undefined} the identifier a variable declaration destructures with the pattern
     * (`const { a, ...rest } = source`), when it is an object rest binding itself
     */
    function getRestSourceBinding(pattern) {
      const declarator = pattern.parent;
      return declarator?.type === AST_NODE_TYPES.VariableDeclarator &&
        declarator.id === pattern &&
        declarator.init?.type === AST_NODE_TYPES.Identifier &&
        isObjectRestBinding(declarator.init)
        ? declarator.init
        : undefined;
    }

    /**
     * @param {TSESTree.Identifier} use a reference to an object rest binding
     * @returns {ts.Type[]} the constituents of the binding's (possibly narrowed) type at the use
     */
    function getRestConstituents(use) {
      const restType = getType(use);
      return restType === undefined || isUnknownType(restType) ? [] : getSpreadConstituents(restType);
    }

    /**
     * The source constituents an object rest binding may be the rest of where it is used: a rest narrowed to some
     * branches of a union source keeps only their markers. A rest constituent that matches no source branch may be
     * the rest of any of them.
     * @param {TSESTree.ObjectPattern} pattern the object pattern whose rest element binds it
     * @param {ts.Type[]} restConstituents the constituents the binding may hold at the use
     * @returns {ts.Type[] | undefined} the reachable source constituents, or undefined when the source type is unknown
     */
    function getReachableRestSources(pattern, restConstituents) {
      const sourceType = getType(pattern);
      if (sourceType === undefined || isUnknownType(sourceType)) {
        return undefined;
      }
      const all = getConstituents(sourceType);
      if (restConstituents.length === 0) {
        return all;
      }
      /** @type {Set<ts.Type>} */
      const reachable = new Set();
      for (const constituent of restConstituents) {
        const sources = getRestSources(constituent, pattern);
        if (sources === undefined || sources.length === 0) {
          return all;
        }
        sources.forEach(source => reachable.add(source));
      }
      return [...reachable];
    }

    /**
     * Whether a type is a resolved slot: `SlotComponentType` always declares the `SLOT_ELEMENT_TYPE_SYMBOL` key.
     * @param {ts.Type} type an apparent object type
     */
    const isResolvedSlotType = type =>
      typeChecker
        .getPropertiesOfType(type)
        .some(prop => String(prop.escapedName).startsWith('__@SLOT_ELEMENT_TYPE_SYMBOL@') && !isOptional(prop));

    /**
     * `SlotComponentType` (the type of a resolved slot) extends React's `FunctionComponent`, but slots are plain props
     * objects at runtime, so the statics it declares (such as `displayName`) are never set on them. Ordinary
     * components can have them set (`Component.displayName = 'Widget'`), so only resolved slots are exempt: callers
     * check `isResolvedSlotType` once per spread type before checking its props with this.
     * @param {ts.Symbol} prop
     */
    function isFunctionComponentStatic(prop) {
      const declarations = prop.declarations ?? [];
      return (
        declarations.length > 0 &&
        declarations.every(
          declaration =>
            ts.isInterfaceDeclaration(declaration.parent) && declaration.parent.name.text === 'FunctionComponent',
        )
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

        const [valueArgument, options] = node.arguments;
        if (options?.type !== AST_NODE_TYPES.ObjectExpression) {
          return;
        }
        // An object rest binding (`const { a, ...rest } = props`) is always a plain props object, so passing it is
        // checked like `{ ...rest }`. Other values may be shorthands that `resolveShorthand` wraps as children.
        const isRestValue = valueArgument?.type === AST_NODE_TYPES.Identifier && isObjectRestBinding(valueArgument);
        if (valueArgument?.type !== AST_NODE_TYPES.ObjectExpression && !isRestValue) {
          return;
        }
        /** @type {TSESTree.ObjectExpression} */
        const value =
          valueArgument.type === AST_NODE_TYPES.ObjectExpression
            ? valueArgument
            : /** @type {TSESTree.ObjectExpression} */ (
                /** @type {unknown} */ ({
                  type: AST_NODE_TYPES.ObjectExpression,
                  properties: [{ type: AST_NODE_TYPES.SpreadElement, argument: valueArgument }],
                })
              );

        const spreads = value.properties.filter(
          /** @returns {property is TSESTree.SpreadElement} */
          property => property.type === AST_NODE_TYPES.SpreadElement,
        );
        if (spreads.length === 0) {
          return;
        }

        const location = esTreeNodeToTSNodeMap.get(node);
        // The synthetic `{ ...rest }` of an object rest binding has no TypeScript node, so read the argument's type.
        if (hasRenderCallback(value, location) || isNormalizedToChildren(value, getType(valueArgument), location)) {
          return;
        }
        const elementType = getOptionValues(options, 'elementType', location);
        if (!elementType || elementType.maybeAbsent) {
          return;
        }
        const elementTypes = getElementTypes(elementType.sources, location);
        if (!elementTypes) {
          return;
        }

        const rootTags = getRootTags(value, options, [...elementTypes.tags], location);
        if (!rootTags) {
          // `as` can be a component or an unknown string, so the rendered element is unknown.
          return;
        }
        // `as` only replaces intrinsic element types: a component element type receives it as a prop.
        const tags = elementTypes.tags.size > 0 ? rootTags : [];
        const { components } = elementTypes;
        const allProps = getIntrinsicProps(location.getSourceFile());
        const tagProps = tags.map(tag => allProps.get(tag));
        if (tagProps.some(props => !props)) {
          // Unknown tag: nothing to compare against.
          return;
        }

        /** @param {string} name */
        const isValidOnSomeRoot = name =>
          tagProps.some(props => props?.has(name)) || components.some(component => component.accepts(name));

        for (const spread of spreads) {
          const spreadType = getType(spread.argument);
          if (!spreadType || isUnknownType(spreadType)) {
            continue;
          }

          const invalid = new Set();
          for (const constituent of getSpreadConstituents(spreadType)) {
            const apparent = typeChecker.getApparentType(constituent);
            const resolvedSlot = isResolvedSlotType(apparent);
            for (const prop of typeChecker.getPropertiesOfType(apparent)) {
              const { name } = prop;
              if (
                invalid.has(name) ||
                isSymbolKeyed(prop) ||
                !isSpreadable(prop) ||
                isPortalPhantomField(prop, constituent, location, spread.argument) ||
                (resolvedSlot && isFunctionComponentStatic(prop)) ||
                isAlwaysAllowed(name) ||
                isValidOnSomeRoot(name) ||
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
              node: isRestValue ? valueArgument : spread,
              messageId: components.length > 0 ? 'customComponentProps' : 'customProps',
              data: {
                names: names.map(name => `\`${name}\``).join(', '),
                tags: [...[...tags].sort(), ...components.map(component => component.label)].join('> | <'),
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
