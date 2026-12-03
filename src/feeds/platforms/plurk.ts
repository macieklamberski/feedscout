import { getPathSegments, isAnyOf, isHostOf } from 'trousse'
import { plurk } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: plurks, responses.

export type PlurkUrl = { kind: 'post'; postId: string } | { kind: 'user'; username: string }

const hosts = plurk.hosts.exact

const feeds = withHintLabels(plurk.feeds)

export const parsePlurkUrl = (url: string): PlurkUrl | undefined => {
  if (!isHostOf(url, hosts)) {
    return
  }

  const segments = getPathSegments(url)
  const [mobileOrRoute] = segments
  const isMobile = isAnyOf(mobileOrRoute, 'm')
  const [route, value] = isMobile ? segments.slice(1) : segments
  const page = plurk.pages.readUrl(url)

  if (isAnyOf(route, 'p')) {
    if (!value || page?.key !== 'post') {
      return
    }

    return { kind: 'post', postId: page.values.postId }
  }

  const username = isAnyOf(route, 'u') ? value : route

  // Plurk names carry no dots, so a dotted segment such as robots.txt is a file of the site.
  if (!username || username.includes('.') || page?.key !== 'user') {
    return
  }

  return { kind: 'user', username: page.values.username }
}

export const plurkHandler: PlatformHandler = {
  match: (url) => {
    return parsePlurkUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parsePlurkUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = plurk.pages.readUrl(url)?.rawValues

    if (parsed.kind === 'post') {
      return [feeds.getFeedEntry('responses', { values: { postId: parsed.postId }, rawValues })]
    }

    return [feeds.getFeedEntry('plurks', { values: { username: parsed.username }, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
