import { isPresent } from 'trousse'
import { ning } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: topic.
// Handler needed for: activity, blog, blog-featured, events, forum, forum-featured, groups, groups-featured, members, members-featured, notes, pages, photos, photos-featured, videos, videos-featured.

const feeds = withHintLabels(ning.feeds)

// Ning 3 networks send the same `ning_session` cookie and `x-xn-trace-token` header but serve
// none of these feeds, and only the classic networks load assets from this path.
export const isNingHtml = (content: string): boolean => {
  return content.includes('static.ning.com/socialnetworkmain/')
}

export const ningHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (!hasMarker(content, headers, { html: isNingHtml })) {
      return false
    }

    return ning.pages.readUrl(url, { isAnyHost: true }) !== undefined
  },

  resolve: (url) => {
    const page = ning.pages.readUrl(url, { isAnyHost: true })
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const { values, rawValues } = page

    // The featured posts and topics and the member, photo, video, event, group, page and notes
    // lists need no value from the page, so every page builds them after its own feeds.
    if (page.key === 'topic') {
      return [
        pageFeeds.getFeedEntry('topic', { values, rawValues }),
        pageFeeds.getFeedEntry('forum-group', { values, rawValues }),
        pageFeeds.getFeedEntry('activity'),
        pageFeeds.getFeedEntry('blog'),
        pageFeeds.getFeedEntry('blog-featured'),
        pageFeeds.getFeedEntry('forum'),
        pageFeeds.getFeedEntry('forum-featured'),
        pageFeeds.getFeedEntry('members'),
        pageFeeds.getFeedEntry('members-featured'),
        pageFeeds.getFeedEntry('photos'),
        pageFeeds.getFeedEntry('photos-featured'),
        pageFeeds.getFeedEntry('videos'),
        pageFeeds.getFeedEntry('videos-featured'),
        pageFeeds.getFeedEntry('events'),
        pageFeeds.getFeedEntry('groups'),
        pageFeeds.getFeedEntry('groups-featured'),
        pageFeeds.getFeedEntry('pages'),
        pageFeeds.getFeedEntry('notes'),
      ].filter(isPresent)
    }

    if (page.key === 'group') {
      return [
        pageFeeds.getFeedEntry('forum-group', { values, rawValues }),
        pageFeeds.getFeedEntry('activity'),
        pageFeeds.getFeedEntry('blog'),
        pageFeeds.getFeedEntry('blog-featured'),
        pageFeeds.getFeedEntry('forum'),
        pageFeeds.getFeedEntry('forum-featured'),
        pageFeeds.getFeedEntry('members'),
        pageFeeds.getFeedEntry('members-featured'),
        pageFeeds.getFeedEntry('photos'),
        pageFeeds.getFeedEntry('photos-featured'),
        pageFeeds.getFeedEntry('videos'),
        pageFeeds.getFeedEntry('videos-featured'),
        pageFeeds.getFeedEntry('events'),
        pageFeeds.getFeedEntry('groups'),
        pageFeeds.getFeedEntry('groups-featured'),
        pageFeeds.getFeedEntry('pages'),
        pageFeeds.getFeedEntry('notes'),
      ]
    }

    return [
      pageFeeds.getFeedEntry('activity'),
      pageFeeds.getFeedEntry('blog'),
      pageFeeds.getFeedEntry('blog-featured'),
      pageFeeds.getFeedEntry('forum'),
      pageFeeds.getFeedEntry('forum-featured'),
      pageFeeds.getFeedEntry('members'),
      pageFeeds.getFeedEntry('members-featured'),
      pageFeeds.getFeedEntry('photos'),
      pageFeeds.getFeedEntry('photos-featured'),
      pageFeeds.getFeedEntry('videos'),
      pageFeeds.getFeedEntry('videos-featured'),
      pageFeeds.getFeedEntry('events'),
      pageFeeds.getFeedEntry('groups'),
      pageFeeds.getFeedEntry('groups-featured'),
      pageFeeds.getFeedEntry('pages'),
      pageFeeds.getFeedEntry('notes'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
