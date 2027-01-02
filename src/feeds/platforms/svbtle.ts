import { svbtle } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker } from '../../common/utils/markers.js'
import { hasMetaContent } from '../../common/utils/pages.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(svbtle.feeds)

export const isSvbtleHtml = (content: string): boolean => {
  return (
    hasMetaContent(content, 'generator', 'Svbtle.com') ||
    content.includes('https://lightning.svbtle.com/cargo/')
  )
}

export const svbtleHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    // `www.svbtle.com/feed` answers 200 with an HTML page, and `svbtle.com/{user}/feed` does not
    // exist.
    if (svbtle.pages.readUrl(url)?.key === 'platform') {
      return false
    }

    return hasMarker(content, headers, { html: isSvbtleHtml })
  },

  resolve: (url) => {
    const pageFeeds = feeds.forSite(url)

    if (!pageFeeds || svbtle.pages.readUrl(url)?.key === 'platform') {
      return []
    }

    return [pageFeeds.getFeedEntry('posts')]
  },

  getFeedHint: feeds.getFeedHint,
}
