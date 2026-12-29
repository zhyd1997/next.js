import type { API, FileInfo, Options } from 'jscodeshift'
import { createParserFromPath } from '../lib/parser'
import { collectNextImageBindings } from './lib/next-image-priority-to-preload/collect-bindings'
import {
  transformGetImagePropsCalls,
  transformNextImageJSX,
} from './lib/next-image-priority-to-preload/transform-usage'

export default function transformer(
  file: FileInfo,
  _api: API,
  options: Options
) {
  if (!file.source.includes('next/image')) {
    return file.source
  }

  const j = createParserFromPath(file.path)
  const root = j(file.source)

  const bindings = collectNextImageBindings(j, root)
  if (bindings.isEmpty) {
    return file.source
  }

  const jsxChanged = transformNextImageJSX(j, root, bindings)
  const callsChanged = transformGetImagePropsCalls(j, root, bindings)

  if (!jsxChanged && !callsChanged) {
    return file.source
  }

  return root.toSource(options)
}
