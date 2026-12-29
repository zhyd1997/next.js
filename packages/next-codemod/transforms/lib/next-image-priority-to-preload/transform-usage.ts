import type {
  ASTPath,
  CallExpression,
  Collection,
  JSCodeshift,
  JSXOpeningElement,
  ObjectExpression,
} from 'jscodeshift'
import {
  getMemberPropertyName,
  getStaticPropertyKeyName,
  getStringLiteralValue,
  isTrackedBinding,
  unwrapExpression,
} from './ast-utils'
import type { NextImageBindings } from './collect-bindings'

function transformJSXOpeningElement(
  j: JSCodeshift,
  openingElement: JSXOpeningElement
): boolean {
  const attributes = openingElement.attributes
  if (!attributes || attributes.length === 0) {
    return false
  }

  let hasExistingPreload = false
  const priorityIndices: number[] = []

  for (let i = 0; i < attributes.length; i++) {
    const attr = attributes[i]
    if (attr.type !== 'JSXAttribute' || attr.name.type !== 'JSXIdentifier') {
      continue
    }
    if (attr.name.name === 'preload') {
      hasExistingPreload = true
    } else if (attr.name.name === 'priority') {
      priorityIndices.push(i)
    }
  }

  if (priorityIndices.length === 0) {
    return false
  }

  if (hasExistingPreload) {
    // Keep the explicit `preload` prop and strip redundant `priority` prop(s).
    const indicesToRemove = new Set(priorityIndices)
    openingElement.attributes = attributes.filter(
      (_, idx) => !indicesToRemove.has(idx)
    )
    return true
  }

  // Rename the last `priority` attribute to `preload` (and drop any earlier duplicate `priority` attrs).
  const keepPriorityIndex = priorityIndices[priorityIndices.length - 1]
  const targetAttr = attributes[keepPriorityIndex]
  if (targetAttr.type === 'JSXAttribute') {
    const newIdentifier = j.jsxIdentifier('preload')
    if (targetAttr.name.comments) {
      newIdentifier.comments = targetAttr.name.comments
    }
    targetAttr.name = newIdentifier
  }

  if (priorityIndices.length > 1) {
    const duplicateIndices = new Set(priorityIndices.slice(0, -1))
    openingElement.attributes = attributes.filter(
      (_, idx) => !duplicateIndices.has(idx)
    )
  }

  return true
}

function transformImagePropsObject(
  j: JSCodeshift,
  objExpr: ObjectExpression
): boolean {
  const properties = objExpr.properties
  if (!properties || properties.length === 0) {
    return false
  }

  let hasExistingPreload = false
  const priorityIndices: number[] = []

  for (let i = 0; i < properties.length; i++) {
    const prop = properties[i]
    const keyName = getStaticPropertyKeyName(prop)
    if (keyName === 'preload') {
      hasExistingPreload = true
    } else if (keyName === 'priority') {
      priorityIndices.push(i)
    }
  }

  if (priorityIndices.length === 0) {
    return false
  }

  if (hasExistingPreload) {
    const indicesToRemove = new Set(priorityIndices)
    objExpr.properties = properties.filter(
      (_, idx) => !indicesToRemove.has(idx)
    )
    return true
  }

  const keepPriorityIndex = priorityIndices[priorityIndices.length - 1]
  const targetProp = properties[keepPriorityIndex]

  if (targetProp.type === 'ObjectProperty' || targetProp.type === 'Property') {
    if (targetProp.shorthand) {
      // Expand `{ priority }` into `{ preload: priority }` so we still reference the local `priority` variable.
      targetProp.shorthand = false
      targetProp.key = j.identifier('preload')
      targetProp.value = j.identifier('priority')
    } else if (targetProp.key.type === 'Identifier') {
      const newKey = j.identifier('preload')
      if (targetProp.key.comments) {
        newKey.comments = targetProp.key.comments
      }
      targetProp.key = newKey
    } else if (getStringLiteralValue(targetProp.key) === 'priority') {
      const newKey = j.stringLiteral('preload')
      if (targetProp.key.comments) {
        newKey.comments = targetProp.key.comments
      }
      targetProp.key = newKey
    }
  }

  if (priorityIndices.length > 1) {
    const duplicateIndices = new Set(priorityIndices.slice(0, -1))
    objExpr.properties = properties.filter(
      (_, idx) => !duplicateIndices.has(idx)
    )
  }

  return true
}

export function transformNextImageJSX(
  j: JSCodeshift,
  root: Collection,
  bindings: NextImageBindings
): boolean {
  const { componentBindings, namespaceBindings } = bindings
  if (componentBindings.size === 0 && namespaceBindings.size === 0) {
    return false
  }

  let hasChanges = false

  root.find(j.JSXOpeningElement).forEach((path: ASTPath<JSXOpeningElement>) => {
    const nameNode = path.node.name
    let matchesImageComponent = false

    if (nameNode.type === 'JSXIdentifier') {
      matchesImageComponent = isTrackedBinding(
        componentBindings,
        nameNode.name,
        path
      )
    } else if (
      nameNode.type === 'JSXMemberExpression' &&
      nameNode.object.type === 'JSXIdentifier' &&
      nameNode.property.type === 'JSXIdentifier' &&
      nameNode.property.name === 'default'
    ) {
      matchesImageComponent = isTrackedBinding(
        namespaceBindings,
        nameNode.object.name,
        path
      )
    }

    if (matchesImageComponent && transformJSXOpeningElement(j, path.node)) {
      hasChanges = true
    }
  })

  return hasChanges
}

export function transformGetImagePropsCalls(
  j: JSCodeshift,
  root: Collection,
  bindings: NextImageBindings
): boolean {
  const { getImagePropsBindings, namespaceBindings } = bindings
  if (getImagePropsBindings.size === 0 && namespaceBindings.size === 0) {
    return false
  }

  let hasChanges = false

  root.find(j.CallExpression).forEach((path: ASTPath<CallExpression>) => {
    const callee = path.node.callee
    let matchesGetImageProps = false

    if (callee.type === 'Identifier') {
      matchesGetImageProps = isTrackedBinding(
        getImagePropsBindings,
        callee.name,
        path
      )
    } else if (
      callee.type === 'MemberExpression' &&
      callee.object.type === 'Identifier' &&
      getMemberPropertyName(callee) === 'getImageProps'
    ) {
      matchesGetImageProps = isTrackedBinding(
        namespaceBindings,
        callee.object.name,
        path
      )
    }

    if (!matchesGetImageProps) {
      return
    }

    const firstArg = unwrapExpression(path.node.arguments[0])
    if (
      firstArg &&
      firstArg.type === 'ObjectExpression' &&
      transformImagePropsObject(j, firstArg)
    ) {
      hasChanges = true
    }
  })

  return hasChanges
}
