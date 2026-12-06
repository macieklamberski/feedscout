import { isPresent } from 'trousse'
import { vimeo } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: channel, group, likes.
// Handler needed for: album, videos.

const feeds = withHintLabels(vimeo.feeds)

export const vimeoHandler: PlatformHandler = {
  match: (url) => {
    return vimeo.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = vimeo.pages.readUrl(url)

    if (!page) {
      return []
    }

    const { values, rawValues } = page

    if (page.key === 'channel' || page.key === 'group' || page.key === 'album') {
      // The album table builds no feed for an id that is not digits.
      return [feeds.getFeedEntry(page.key, { values, rawValues })].filter(isPresent)
    }

    if (page.key === 'likes') {
      return [
        feeds.getFeedEntry('likes', { values, rawValues }),
        feeds.getFeedEntry('videos', { values, rawValues }),
      ]
    }

    return [feeds.getFeedEntry('videos', { values, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
