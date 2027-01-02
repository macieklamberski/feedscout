import { friendica } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker } from '../../common/utils/markers.js'
import { hasMetaContent } from '../../common/utils/pages.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(friendica.feeds)

export const isFriendicaHtml = (content: string): boolean => {
  return hasMetaContent(content, 'generator', 'Friendica')
}

export const isFriendicaHeaders = (headers: Headers): boolean => {
  return headers.has('x-friendica-version')
}

export const friendicaHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (friendica.pages.readUrl(url, { isAnyHost: true }) === undefined) {
      return false
    }

    return hasMarker(content, headers, { html: isFriendicaHtml, headers: isFriendicaHeaders })
  },

  resolve: (url) => {
    const page = friendica.pages.readUrl(url, { isAnyHost: true })
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    return [
      pageFeeds.getFeedEntry('posts', { values: page.values, rawValues: page.rawValues }),
      pageFeeds.getFeedEntry('comments', { values: page.values, rawValues: page.rawValues }),
      pageFeeds.getFeedEntry('replies', { values: page.values, rawValues: page.rawValues }),
      pageFeeds.getFeedEntry('activity', { values: page.values, rawValues: page.rawValues }),
    ]
  },
}
