import { coerceArray, feedMimeTypes, genericFeedMimeTypes, isPresent } from 'trousse'
import type { DiscoverUriEntry, LinkSelector } from '../common/types.js'
import {
  findElements,
  getDedupeKey,
  matchesAnyOfLinkSelectors,
  type ReadLinkFn,
  readLinkAttribute,
} from '../common/utils.js'

// The REST API address WordPress declares for a page as a JSON alternate. A site with plain
// permalinks writes it as `/index.php?rest_route=/wp/v2/…`. A feed can carry either in its query.
const wordpressApiPathRegex = /^[^?#]*wp-json\/wp\//i
export const wordpressApiRouteRegex = /^[^?#]*\?([^?#]*&)?rest_route=(\/|%2f)wp(\/|%2f)/i

// text/plain names no feed format, so a link of that type is no feed hint.
export const mimeTypes = [...feedMimeTypes, ...genericFeedMimeTypes]
  .map((type) => type.mime)
  .filter((mime) => mime !== 'text/plain')

export const linkSelectors: Array<LinkSelector> = [
  {
    rel: 'alternate',
    types: mimeTypes,
    ignoredUris: [wordpressApiPathRegex, wordpressApiRouteRegex],
  },
  { rel: 'feed' },
]

// The entries of a handler, then the feeds the page declares, picked as the HTML method picks its
// links. A feed listed twice keeps its first entry.
export const withDeclaredFeeds = (
  entries: Array<DiscoverUriEntry | undefined>,
  content: string | undefined,
  readLink: ReadLinkFn,
): Array<DiscoverUriEntry> => {
  const links = findElements(content ?? '', ({ name, attribs }) => {
    return (
      name === 'link' &&
      matchesAnyOfLinkSelectors(attribs.rel ?? '', attribs.type, linkSelectors, attribs.href)
    )
  })
  const declared = links
    .map((link) => readLinkAttribute(link, 'href', readLink))
    .filter(isPresent)
    .map((uri) => ({ uri }))
  const seen = new Set<string>()
  const unique: Array<DiscoverUriEntry> = []

  for (const entry of [...entries.filter(isPresent), ...declared]) {
    const keys = coerceArray(entry.uri).map(getDedupeKey)

    if (keys.some((key) => seen.has(key))) {
      continue
    }

    for (const key of keys) {
      seen.add(key)
    }

    unique.push(entry)
  }

  return unique
}
