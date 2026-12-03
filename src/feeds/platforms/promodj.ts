import { getPathSegments, isHostOf } from 'trousse'
import { promodj } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

export type PromodjUrl = { kind: 'profile'; username: string }

const hosts = promodj.hosts.exact

const feeds = withHintLabels(promodj.feeds)

export const parsePromodjUrl = (url: string): PromodjUrl | undefined => {
  if (!isHostOf(url, hosts)) {
    return
  }

  const [username] = getPathSegments(url)

  if (!username) {
    return
  }

  return { kind: 'profile', username }
}

export const promodjHandler: PlatformHandler = {
  match: (url) => {
    return parsePromodjUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parsePromodjUrl(url)

    if (!parsed) {
      return []
    }

    const params = { username: parsed.username }

    return [
      feeds.getFeedEntry('podcast', { values: params }),
      feeds.getFeedEntry('content', { values: params }),
      feeds.getFeedEntry('blog', { values: params }),
      feeds.getFeedEntry('favorites', { values: params }),
      feeds.getFeedEntry('events', { values: params }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
