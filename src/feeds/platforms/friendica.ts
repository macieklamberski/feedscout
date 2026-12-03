import { friendica } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker, hasMetaContent } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type FriendicaUrl = { kind: 'profile'; username: string }

const feeds = withHintLabels(friendica.feeds)

export const isFriendicaHtml = (content: string): boolean => {
  return hasMetaContent(content, 'generator', 'Friendica')
}

export const isFriendicaHeaders = (headers: Headers): boolean => {
  return headers.has('x-friendica-version')
}

export const parseFriendicaUrl = (url: string): FriendicaUrl | undefined => {
  const page = friendica.pages.readUrl(url, { isAnyHost: true })

  if (page?.key !== 'profile') {
    return
  }

  return { kind: 'profile', username: page.values.username }
}

export const friendicaHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (parseFriendicaUrl(url) === undefined) {
      return false
    }

    return hasMarker(content, headers, { html: isFriendicaHtml, headers: isFriendicaHeaders }, url)
  },

  resolve: (url) => {
    const parsed = parseFriendicaUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    const values = { username: parsed.username }
    const rawValues = friendica.pages.readUrl(url, { isAnyHost: true })?.rawValues

    return [
      page.getFeedEntry('posts', { values, rawValues }),
      page.getFeedEntry('comments', { values, rawValues }),
      page.getFeedEntry('replies', { values, rawValues }),
      page.getFeedEntry('activity', { values, rawValues }),
    ]
  },
}
