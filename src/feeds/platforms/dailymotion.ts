import { dailymotion } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: channel, playlist, search, trending, videos.

const feeds = withHintLabels(dailymotion.feeds)

export const dailymotionHandler: PlatformHandler = {
  match: (url) => {
    return dailymotion.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = dailymotion.pages.readUrl(url)

    if (!page) {
      return []
    }

    // The trending feed needs no value from the page, so every page builds it after its own feeds.
    // A video page has no feed of its own.
    if (page.key === 'trending' || page.key === 'video') {
      return [feeds.getFeedEntry('trending')]
    }

    const { values, rawValues } = page

    // A share url appends a `_title-slug` to the id, and the feed answers with it as well.
    if (page.key === 'playlist') {
      return [feeds.getFeedEntry('playlist', { values, rawValues }), feeds.getFeedEntry('trending')]
    }

    if (page.key === 'search') {
      return [feeds.getFeedEntry('search', { values, rawValues }), feeds.getFeedEntry('trending')]
    }

    // A channel outside [\w-], such as news.tv, has no /rss/channel/ feed: it answers 404.
    if (page.key === 'channel') {
      return [feeds.getFeedEntry('channel', { values, rawValues }), feeds.getFeedEntry('trending')]
    }

    return [feeds.getFeedEntry('videos', { values, rawValues }), feeds.getFeedEntry('trending')]
  },

  getFeedHint: feeds.getFeedHint,
}
