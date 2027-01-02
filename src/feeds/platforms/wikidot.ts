import { wikidot } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker } from '../../common/utils/markers.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: forum-posts, forum-threads, site-changes.

const feeds = withHintLabels(wikidot.feeds)

export const isWikidotHtml = (content: string): boolean => {
  return content.includes('WIKIDOT.page.listeners.editClick()')
}

export const wikidotHandler: PlatformHandler = {
  match: (_url, { content, headers } = {}) => {
    return hasMarker(content, headers, { html: isWikidotHtml })
  },

  resolve: (url) => {
    const page = wikidot.pages.readUrl(url, { isAnyHost: true })
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const { values, rawValues } = page

    // A thread page names its thread and a forum category page its category, after any title slug.
    if (page.key === 'thread') {
      return [
        pageFeeds.getFeedEntry('forum-thread', { values, rawValues }),
        pageFeeds.getFeedEntry('site-changes'),
        pageFeeds.getFeedEntry('forum-threads'),
        pageFeeds.getFeedEntry('forum-posts'),
      ]
    }

    if (page.key === 'category') {
      return [
        pageFeeds.getFeedEntry('forum-category-threads', { values, rawValues }),
        pageFeeds.getFeedEntry('forum-category-posts', { values, rawValues }),
        pageFeeds.getFeedEntry('site-changes'),
        pageFeeds.getFeedEntry('forum-threads'),
        pageFeeds.getFeedEntry('forum-posts'),
      ]
    }

    return [
      pageFeeds.getFeedEntry('site-changes'),
      pageFeeds.getFeedEntry('forum-threads'),
      pageFeeds.getFeedEntry('forum-posts'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
