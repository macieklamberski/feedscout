import { hatenaFotolife } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: folder, model, photos, star-friends, stars, tag.
// Handler needed for: recent.

const feeds = withHintLabels(hatenaFotolife.feeds)

export const hatenaFotolifeHandler: PlatformHandler = {
  match: (url) => {
    return hatenaFotolife.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = hatenaFotolife.pages.readUrl(url)

    if (!page) {
      return []
    }

    if (page.key === 'userlist') {
      return [feeds.getFeedEntry('recent')]
    }

    const params = { values: page.values, rawValues: page.rawValues }

    // A listing page links its feed with the value as the page URL spells it.
    if (page.key === 'site-model') {
      return [feeds.getFeedEntry('site-model', params), feeds.getFeedEntry('recent')]
    }

    if (page.key === 'focal-length') {
      return [feeds.getFeedEntry('focal-length', params), feeds.getFeedEntry('recent')]
    }

    if (page.key === 'color') {
      return [feeds.getFeedEntry('color', params), feeds.getFeedEntry('recent')]
    }

    if (page.key === 'model') {
      return [feeds.getFeedEntry('model', params), feeds.getFeedEntry('recent')]
    }

    if (page.key === 'folder') {
      return [feeds.getFeedEntry('folder', params), feeds.getFeedEntry('recent')]
    }

    if (page.key === 'tag') {
      return [feeds.getFeedEntry('tag', params), feeds.getFeedEntry('recent')]
    }

    if (page.key === 'favorite') {
      return [feeds.getFeedEntry('stars', params), feeds.getFeedEntry('recent')]
    }

    if (page.key === 'star-friends') {
      return [feeds.getFeedEntry('star-friends', params), feeds.getFeedEntry('recent')]
    }

    // Photo pages and the user feed fall back to the user.
    return [feeds.getFeedEntry('photos', params), feeds.getFeedEntry('recent')]
  },

  getFeedHint: feeds.getFeedHint,
}
