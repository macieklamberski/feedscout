import { homeland } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getCookieNames, hasMarker } from '../../common/utils/markers.js'
import { hasMetaContent } from '../../common/utils/pages.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: topics, user.
// Handler needed for: node.

const feeds = withHintLabels(homeland.feeds)

export const isHomelandHtml = (content: string): boolean => {
  return hasMetaContent(content, 'generator', 'Homeland')
}

export const isHomelandHeaders = (headers: Headers): boolean => {
  return getCookieNames(headers).includes('_homeland_session')
}

export const homelandHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (!hasMarker(content, headers, { html: isHomelandHtml, headers: isHomelandHeaders })) {
      return false
    }

    return homeland.pages.readUrl(url, { isAnyHost: true }) !== undefined
  },

  resolve: (url) => {
    const page = homeland.pages.readUrl(url, { isAnyHost: true })
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    if (page.key === 'node') {
      return [
        pageFeeds.getFeedEntry('node', { values: page.values, rawValues: page.rawValues }),
        pageFeeds.getFeedEntry('topics'),
      ]
    }

    if (page.key === 'user') {
      return [
        pageFeeds.getFeedEntry('user', { values: page.values, rawValues: page.rawValues }),
        pageFeeds.getFeedEntry('topics'),
      ]
    }

    return [pageFeeds.getFeedEntry('topics')]
  },
}
