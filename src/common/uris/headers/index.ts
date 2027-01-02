import { parseLinkHeader } from 'trousse'
import { matchesAnyOfLinkSelectors } from '../../utils.js'
import type { HeadersMethodOptions } from './types.js'

export const discoverUrisFromHeaders = (
  headers: Headers,
  options: HeadersMethodOptions,
): Array<string> => {
  const uris = new Set<string>()

  for (const { target, rel, type } of parseLinkHeader(headers.get('link'))) {
    if (rel && matchesAnyOfLinkSelectors(rel, type, options.linkSelectors, target)) {
      uris.add(target)
    }
  }

  return [...uris]
}
