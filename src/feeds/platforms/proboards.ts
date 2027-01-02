import { proboards } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker } from '../../common/utils/markers.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(proboards.feeds)

// Every forum page loads the core script from storage.proboards.com or storage.forums.net, on a
// custom domain too.
export const isProboardsHtml = (content: string): boolean => {
  return content.includes('/forum/js/proboards.combined_')
}

export const proboardsHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    const page = proboards.pages.readUrl(url)

    // A URL off the ProBoards hosts is a custom domain, told by the page.
    if (!page) {
      return hasMarker(content, headers, { html: isProboardsHtml })
    }

    return page.key !== 'platform'
  },

  resolve: (url) => {
    const pageFeeds = feeds.forSite(url)

    if (proboards.pages.readUrl(url)?.key === 'platform' || !pageFeeds) {
      return []
    }

    return [pageFeeds.getFeedEntry('posts')]
  },

  getFeedHint: feeds.getFeedHint,
}
