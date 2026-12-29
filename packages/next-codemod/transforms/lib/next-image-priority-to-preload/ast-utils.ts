import type { ASTNode } from 'jscodeshift'

export type ScopeLike = {
  lookup?: (name: string) => ScopeLike | null
}

export type ScopedBindingMap = Map<string, Set<ScopeLike>>

type TSSatisfiesNode = {
  type: 'TSSatisfiesExpression'
  expression: ASTNode
}

export type MaybeASTNode = ASTNode | TSSatisfiesNode | null | undefined

export function recordBinding(
  map: ScopedBindingMap,
  name: string,
  path: { scope?: ScopeLike | null }
) {
  const scope = path.scope?.lookup?.(name) ?? path.scope
  if (!scope) {
    return
  }
  let scopes = map.get(name)
  if (!scopes) {
    scopes = new Set()
    map.set(name, scopes)
  }
  scopes.add(scope)
}

export function isTrackedBinding(
  map: ScopedBindingMap,
  name: string,
  path: { scope?: ScopeLike | null }
): boolean {
  const scopes = map.get(name)
  if (!scopes || scopes.size === 0) {
    return false
  }
  const resolvedScope = path.scope?.lookup?.(name) ?? path.scope
  return resolvedScope != null && scopes.has(resolvedScope)
}

export function getStringLiteralValue(node: MaybeASTNode): string | null {
  if (!node) {
    return null
  }
  if (node.type === 'StringLiteral') {
    return node.value
  }
  if (node.type === 'Literal' && typeof node.value === 'string') {
    return node.value
  }
  return null
}

export function unwrapExpression(
  node: MaybeASTNode
): ASTNode | null | undefined {
  let current: MaybeASTNode = node
  while (current) {
    if (
      current.type === 'TSAsExpression' ||
      current.type === 'TSSatisfiesExpression' ||
      current.type === 'TSTypeAssertion' ||
      current.type === 'ParenthesizedExpression'
    ) {
      current = current.expression
    } else {
      return current
    }
  }
  return null
}

export function getStaticPropertyKeyName(prop: ASTNode): string | null {
  if (
    (prop.type !== 'ObjectProperty' && prop.type !== 'Property') ||
    prop.computed
  ) {
    return null
  }
  if (prop.key.type === 'Identifier') {
    return prop.key.name
  }
  return getStringLiteralValue(prop.key)
}

export function getPatternLocalIdentifier(
  node: ASTNode | null | undefined
): string | null {
  if (!node) {
    return null
  }
  if (node.type === 'Identifier') {
    return node.name
  }
  if (node.type === 'AssignmentPattern' && node.left.type === 'Identifier') {
    return node.left.name
  }
  return null
}

export function getMemberPropertyName(
  node: ASTNode & { type: 'MemberExpression' }
): string | null {
  if (!node.computed && node.property.type === 'Identifier') {
    return node.property.name
  }
  if (node.computed) {
    return getStringLiteralValue(node.property)
  }
  return null
}

export function isRequireCall(
  node: ASTNode | null | undefined,
  moduleName: string,
  path: { scope?: ScopeLike | null }
): boolean {
  if (
    !node ||
    node.type !== 'CallExpression' ||
    node.callee.type !== 'Identifier' ||
    node.callee.name !== 'require'
  ) {
    return false
  }
  // Ensure `require` is not locally shadowed by a user declaration.
  const requireScope = path.scope?.lookup?.('require') as
    | (ScopeLike & { isGlobal?: boolean })
    | null
    | undefined
  if (requireScope && !requireScope.isGlobal) {
    return false
  }
  return getStringLiteralValue(node.arguments[0]) === moduleName
}

export function isDynamicImportCall(
  node: ASTNode | null | undefined,
  moduleName: string
): boolean {
  if (!node || node.type !== 'CallExpression') {
    return false
  }
  const isImportCallee =
    node.callee.type === 'Import' ||
    (node.callee.type === 'Identifier' && node.callee.name === 'import')
  if (!isImportCallee) {
    return false
  }
  return getStringLiteralValue(node.arguments[0]) === moduleName
}

export function isAwaitDynamicImport(
  node: ASTNode | null | undefined,
  moduleName: string
): boolean {
  const unwrapped = unwrapExpression(node)
  if (!unwrapped || unwrapped.type !== 'AwaitExpression') {
    return false
  }
  return isDynamicImportCall(unwrapExpression(unwrapped.argument), moduleName)
}
