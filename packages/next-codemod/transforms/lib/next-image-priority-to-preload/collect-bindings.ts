import type { ASTNode, Collection, JSCodeshift } from 'jscodeshift'
import {
  getMemberPropertyName,
  getPatternLocalIdentifier,
  getStaticPropertyKeyName,
  getStringLiteralValue,
  isAwaitDynamicImport,
  isDynamicImportCall,
  isRequireCall,
  isTrackedBinding,
  recordBinding,
  unwrapExpression,
  type ScopeLike,
  type ScopedBindingMap,
} from './ast-utils'

export interface NextImageBindings {
  componentBindings: ScopedBindingMap
  getImagePropsBindings: ScopedBindingMap
  namespaceBindings: ScopedBindingMap
  isEmpty: boolean
}

function doesThenCallbackSelectDefaultOrNamespace(callback: ASTNode): boolean {
  if (
    callback.type !== 'ArrowFunctionExpression' &&
    callback.type !== 'FunctionExpression'
  ) {
    return false
  }
  const param = callback.params[0]
  if (!param) {
    return false
  }

  let returnedExpr: ASTNode | null | undefined = null
  if (callback.body.type === 'BlockStatement') {
    const returnStmt = callback.body.body.find(
      (stmt) => stmt.type === 'ReturnStatement'
    )
    if (returnStmt && returnStmt.type === 'ReturnStatement') {
      returnedExpr = unwrapExpression(returnStmt.argument)
    }
  } else {
    returnedExpr = unwrapExpression(callback.body)
  }

  if (!returnedExpr) {
    return false
  }

  // `(mod) => mod` or `(mod) => mod.default`
  if (param.type === 'Identifier') {
    if (
      returnedExpr.type === 'Identifier' &&
      returnedExpr.name === param.name
    ) {
      return true
    }
    if (
      returnedExpr.type === 'MemberExpression' &&
      returnedExpr.object.type === 'Identifier' &&
      returnedExpr.object.name === param.name &&
      getMemberPropertyName(returnedExpr) === 'default'
    ) {
      return true
    }
    return false
  }

  // `({ default: Img }) => Img`
  if (param.type === 'ObjectPattern') {
    for (const prop of param.properties) {
      if (
        (prop.type === 'ObjectProperty' || prop.type === 'Property') &&
        getStaticPropertyKeyName(prop) === 'default'
      ) {
        const localName = getPatternLocalIdentifier(prop.value)
        return (
          localName != null &&
          returnedExpr.type === 'Identifier' &&
          returnedExpr.name === localName
        )
      }
    }
  }

  return false
}

function doesDynamicLoaderResolveNextImage(loader: ASTNode): boolean {
  if (
    loader.type !== 'ArrowFunctionExpression' &&
    loader.type !== 'FunctionExpression'
  ) {
    return false
  }

  let expr: ASTNode | null | undefined = null
  if (loader.body.type === 'BlockStatement') {
    const returnStmt = loader.body.body.find(
      (stmt) => stmt.type === 'ReturnStatement'
    )
    if (returnStmt && returnStmt.type === 'ReturnStatement') {
      expr = unwrapExpression(returnStmt.argument)
    }
  } else {
    expr = unwrapExpression(loader.body)
  }

  if (!expr) {
    return false
  }

  // `() => import('next/image')`
  if (isDynamicImportCall(expr, 'next/image')) {
    return true
  }

  // `async () => await import('next/image')`
  if (isAwaitDynamicImport(expr, 'next/image')) {
    return true
  }

  // `async () => (await import('next/image')).default`
  if (
    expr.type === 'MemberExpression' &&
    isAwaitDynamicImport(expr.object, 'next/image') &&
    getMemberPropertyName(expr) === 'default'
  ) {
    return true
  }

  // `() => import('next/image').then((mod) => mod.default)`
  if (
    expr.type === 'CallExpression' &&
    expr.callee.type === 'MemberExpression' &&
    getMemberPropertyName(expr.callee) === 'then' &&
    isDynamicImportCall(unwrapExpression(expr.callee.object), 'next/image') &&
    expr.arguments[0] != null &&
    doesThenCallbackSelectDefaultOrNamespace(expr.arguments[0])
  ) {
    return true
  }

  return false
}

function recordDestructuredImageBindings(
  pattern: ASTNode & { type: 'ObjectPattern' },
  path: { scope?: ScopeLike | null },
  componentBindings: ScopedBindingMap,
  getImagePropsBindings: ScopedBindingMap
) {
  for (const prop of pattern.properties) {
    if (prop.type !== 'ObjectProperty' && prop.type !== 'Property') {
      continue
    }
    const keyName = getStaticPropertyKeyName(prop)
    const localName = getPatternLocalIdentifier(prop.value)
    if (!localName) {
      continue
    }
    if (keyName === 'default') {
      recordBinding(componentBindings, localName, path)
    } else if (keyName === 'getImageProps') {
      recordBinding(getImagePropsBindings, localName, path)
    }
  }
}

export function collectNextImageBindings(
  j: JSCodeshift,
  root: Collection
): NextImageBindings {
  const componentBindings: ScopedBindingMap = new Map()
  const getImagePropsBindings: ScopedBindingMap = new Map()
  const namespaceBindings: ScopedBindingMap = new Map()
  const dynamicBindings: ScopedBindingMap = new Map()
  const dynamicNamespaceBindings: ScopedBindingMap = new Map()

  // 1. Collect ESM static imports for `next/image` and `next/dynamic`.
  root.find(j.ImportDeclaration).forEach((path) => {
    if (path.node.importKind === 'type') {
      return
    }
    const sourceValue = getStringLiteralValue(path.node.source)
    if (sourceValue === 'next/dynamic') {
      for (const specifier of path.node.specifiers ?? []) {
        if (specifier.type === 'ImportDefaultSpecifier' && specifier.local) {
          recordBinding(dynamicBindings, specifier.local.name, path)
        } else if (
          specifier.type === 'ImportNamespaceSpecifier' &&
          specifier.local
        ) {
          recordBinding(dynamicNamespaceBindings, specifier.local.name, path)
        } else if (specifier.type === 'ImportSpecifier') {
          const specWithKind = specifier as typeof specifier & {
            importKind?: string
          }
          if (specWithKind.importKind === 'type') {
            continue
          }
          const importedName =
            specifier.imported.type === 'Identifier'
              ? specifier.imported.name
              : getStringLiteralValue(specifier.imported)
          const localName = specifier.local?.name ?? importedName
          if (importedName === 'default' && localName) {
            recordBinding(dynamicBindings, localName, path)
          }
        }
      }
      return
    }

    if (sourceValue !== 'next/image') {
      return
    }

    for (const specifier of path.node.specifiers ?? []) {
      if (specifier.type === 'ImportDefaultSpecifier' && specifier.local) {
        recordBinding(componentBindings, specifier.local.name, path)
      } else if (
        specifier.type === 'ImportNamespaceSpecifier' &&
        specifier.local
      ) {
        recordBinding(namespaceBindings, specifier.local.name, path)
      } else if (specifier.type === 'ImportSpecifier') {
        const specWithKind = specifier as typeof specifier & {
          importKind?: string
        }
        if (specWithKind.importKind === 'type') {
          continue
        }
        const importedName =
          specifier.imported.type === 'Identifier'
            ? specifier.imported.name
            : getStringLiteralValue(specifier.imported)
        const localName = specifier.local?.name ?? importedName
        if (!localName) {
          continue
        }
        if (importedName === 'default') {
          recordBinding(componentBindings, localName, path)
        } else if (importedName === 'getImageProps') {
          recordBinding(getImagePropsBindings, localName, path)
        }
      }
    }
  })

  // 2. Collect `require(...)` and `await import(...)` bindings for `next/dynamic` and `next/image`.
  root.find(j.VariableDeclarator).forEach((path) => {
    const init = unwrapExpression(path.node.init)
    if (!init) {
      return
    }
    const id = path.node.id

    if (
      isRequireCall(init, 'next/dynamic', path) ||
      isAwaitDynamicImport(init, 'next/dynamic')
    ) {
      if (id.type === 'Identifier') {
        if (isRequireCall(init, 'next/dynamic', path)) {
          recordBinding(dynamicBindings, id.name, path)
        }
        recordBinding(dynamicNamespaceBindings, id.name, path)
      } else if (id.type === 'ObjectPattern') {
        for (const prop of id.properties) {
          if (
            (prop.type === 'ObjectProperty' || prop.type === 'Property') &&
            getStaticPropertyKeyName(prop) === 'default'
          ) {
            const localName = getPatternLocalIdentifier(prop.value)
            if (localName) {
              recordBinding(dynamicBindings, localName, path)
            }
          }
        }
      }
      return
    }

    if (
      init.type === 'MemberExpression' &&
      (isRequireCall(unwrapExpression(init.object), 'next/dynamic', path) ||
        isAwaitDynamicImport(init.object, 'next/dynamic')) &&
      getMemberPropertyName(init) === 'default' &&
      id.type === 'Identifier'
    ) {
      recordBinding(dynamicBindings, id.name, path)
      return
    }

    if (isRequireCall(init, 'next/image', path)) {
      if (id.type === 'Identifier') {
        recordBinding(componentBindings, id.name, path)
        recordBinding(namespaceBindings, id.name, path)
      } else if (id.type === 'ObjectPattern') {
        recordDestructuredImageBindings(
          id,
          path,
          componentBindings,
          getImagePropsBindings
        )
      }
      return
    }

    if (isAwaitDynamicImport(init, 'next/image')) {
      if (id.type === 'Identifier') {
        recordBinding(namespaceBindings, id.name, path)
      } else if (id.type === 'ObjectPattern') {
        recordDestructuredImageBindings(
          id,
          path,
          componentBindings,
          getImagePropsBindings
        )
      }
      return
    }

    if (init.type === 'MemberExpression') {
      const targetObj = unwrapExpression(init.object)
      if (
        isRequireCall(targetObj, 'next/image', path) ||
        isAwaitDynamicImport(targetObj, 'next/image')
      ) {
        const propName = getMemberPropertyName(init)
        if (id.type === 'Identifier') {
          if (propName === 'default') {
            recordBinding(componentBindings, id.name, path)
          } else if (propName === 'getImageProps') {
            recordBinding(getImagePropsBindings, id.name, path)
          }
        }
      }
    }
  })

  // 3. Collect `next/dynamic` components resolving to `next/image`.
  if (dynamicBindings.size > 0 || dynamicNamespaceBindings.size > 0) {
    root.find(j.VariableDeclarator).forEach((path) => {
      if (path.node.id.type !== 'Identifier') {
        return
      }
      const init = unwrapExpression(path.node.init)
      if (!init || init.type !== 'CallExpression') {
        return
      }

      let isDynamicCall = false
      if (init.callee.type === 'Identifier') {
        isDynamicCall = isTrackedBinding(
          dynamicBindings,
          init.callee.name,
          path
        )
      } else if (
        init.callee.type === 'MemberExpression' &&
        init.callee.object.type === 'Identifier' &&
        getMemberPropertyName(init.callee) === 'default'
      ) {
        isDynamicCall = isTrackedBinding(
          dynamicNamespaceBindings,
          init.callee.object.name,
          path
        )
      }

      if (!isDynamicCall) {
        return
      }

      const loaderArg = init.arguments[0]
      if (loaderArg && doesDynamicLoaderResolveNextImage(loaderArg)) {
        recordBinding(componentBindings, path.node.id.name, path)
      }
    })
  }

  const isEmpty =
    componentBindings.size === 0 &&
    getImagePropsBindings.size === 0 &&
    namespaceBindings.size === 0

  return {
    componentBindings,
    getImagePropsBindings,
    namespaceBindings,
    isEmpty,
  }
}
