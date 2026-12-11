import { noticeable } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: posts.
// Handler needed for: label.

const feeds = withHintLabels(noticeable.feeds)

// Every newspage template loads its styles from the Noticeable asset host, custom domains too.
export const isNoticeableHtml = (content: string): boolean => {
  return content.includes('assets.noticeable.news/templates/')
}

// A custom domain reads only with any host allowed, and a noticeable.news host off a newspage
// reads as the platform.
const readNoticeablePage = (url: string) => {
  return noticeable.pages.readUrl(url) ?? noticeable.pages.readUrl(url, { isAnyHost: true })
}

export const noticeableHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (
      !noticeable.isOwnHost(url) &&
      !hasMarker(content, headers, { html: isNoticeableHtml }, url)
    ) {
      return false
    }

    const page = readNoticeablePage(url)

    return page !== undefined && page.key !== 'platform'
  },

  resolve: (url) => {
    const page = readNoticeablePage(url)
    const pageFeeds = feeds.forSite(url)

    if (!page || page.key === 'platform' || !pageFeeds) {
      return []
    }

    if (page.key === 'label') {
      const { values, rawValues } = page

      return [
        pageFeeds.getFeedEntry('label', { values, rawValues, format: 'rss' }),
        pageFeeds.getFeedEntry('label', { values, rawValues, format: 'atom' }),
        pageFeeds.getFeedEntry('label', { values, rawValues, format: 'json' }),
        pageFeeds.getFeedEntry('posts', { format: 'rss' }),
        pageFeeds.getFeedEntry('posts', { format: 'atom' }),
        pageFeeds.getFeedEntry('posts', { format: 'json' }),
      ]
    }

    return [
      pageFeeds.getFeedEntry('posts', { format: 'rss' }),
      pageFeeds.getFeedEntry('posts', { format: 'atom' }),
      pageFeeds.getFeedEntry('posts', { format: 'json' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
