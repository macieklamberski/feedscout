import type { Atom } from 'feedsmith'
import { isRelation } from 'trousse'
import locales from '../../locales.json' with { type: 'json' }
import type { DiscoverUriHint, ResolveUrlFn } from '../types.js'
import type { FeedMethodData } from '../uris/feed/types.js'
import { resolveBaseHref } from './links.js'

export const composeHint = (key: string, format?: DiscoverUriHint['format']): DiscoverUriHint => {
  const label = locales.hints[key as keyof typeof locales.hints]

  if (!format) {
    return { key, label }
  }

  return { key, label, format }
}

// The links an Atom feed carries as its own, and an RSS or RDF feed through the Atom namespace.
export const getFeedLinks = (parsed: FeedMethodData): Array<Atom.Link<string>> | undefined => {
  const { format, feed } = parsed

  switch (format) {
    case 'rss':
    case 'rdf':
      return feed.atom?.links
    case 'atom':
      return feed.links
    case 'json':
      return
  }
}

export const getFeedSiteUrl = (parsed: FeedMethodData): string | undefined => {
  const { format, feed } = parsed
  // An Atom link with no rel is an alternate link.
  // See: https://www.rfc-editor.org/rfc/rfc4287#section-4.2.7.2.
  const link = getFeedLinks(parsed)?.find((link) => {
    return isRelation(link.rel ?? 'alternate', 'alternate')
  })

  switch (format) {
    case 'rss':
    case 'rdf':
      return link?.href ?? feed.link
    case 'atom':
      return link?.href
    case 'json':
      return feed.home_page_url
  }
}

// The url a feed's links resolve against: the xml:base of its root element, or the url of the feed.
// See: https://www.rfc-editor.org/rfc/rfc4287#section-2.
export const resolveFeedBaseUrl = (
  parsed: FeedMethodData,
  feedUrl: string | undefined,
  resolveUrlFn: ResolveUrlFn,
): string | undefined => {
  const xmlBase = parsed.format === 'json' ? undefined : parsed.feed.xml?.base

  return resolveBaseHref(xmlBase, feedUrl, resolveUrlFn)
}
