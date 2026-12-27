import { coerceArray, isAnyOf, isPlainObject, isPresent, isString } from 'trousse'
import type { ResolveUrlFn } from '../../types.js'
import { findBaseElement, getJsonLd, resolveBaseHref } from '../../utils.js'

export type JsonLdNode = Record<string, unknown>

const uriProperties = ['url', 'mainEntityOfPage', 'sameAs']

// These properties can also hold plain text, which would resolve to a path.
const uriLikeRegex = /^(?:https?:)?\//i

// The top-level objects of a page's JSON-LD, with the ones an @graph lists.
export const getJsonLdNodes = (content: string): Array<JsonLdNode> => {
  const nodes: Array<JsonLdNode> = []
  const values = getJsonLd(content)

  // The loop also reads the graphs it appends.
  for (const value of values) {
    for (const node of coerceArray(value)) {
      if (isPlainObject(node)) {
        nodes.push(node)
        values.push(node['@graph'])
      }
    }
  }

  return nodes
}

export const isJsonLdType = (node: JsonLdNode, types: Array<string>): boolean => {
  return coerceArray(node['@type']).some((type) => isString(type) && isAnyOf(type, types))
}

const isUriLike = (value: unknown): value is string => {
  return isString(value) && uriLikeRegex.test(value)
}

// The urls a DataFeed names, which may serve the same feed as RSS or Atom.
export const readJsonLdUris = (
  content: string,
  baseUrl: string | undefined,
  resolveUrlFn: ResolveUrlFn,
): Array<string> => {
  const baseHref = findBaseElement(content)?.attribs.href
  const base = resolveBaseHref(baseHref, baseUrl, resolveUrlFn)

  return getJsonLdNodes(content)
    .filter((node) => isJsonLdType(node, ['DataFeed']))
    .flatMap((node) => uriProperties.flatMap((property) => coerceArray(node[property])))
    .filter(isUriLike)
    .map((uri) => resolveUrlFn(uri, base))
    .filter(isPresent)
}
