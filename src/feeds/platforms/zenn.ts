import { zenn } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: posts, publication, topic, trending.
// Handler needed for: all-posts.

export const hosts = zenn.hosts.exact

const feeds = withHintLabels(zenn.feeds)

export const zennHandler: PlatformHandler = {
  match: (url) => {
    return zenn.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = zenn.pages.readUrl(url)

    if (!page) {
      return []
    }

    const { rawValues } = page

    // The trending feed needs no value from the page, so every page builds it after its own feeds.
    if (page.key === 'topic') {
      return [
        feeds.getFeedEntry('topic', { values: { topic: page.values.topic }, rawValues }),
        feeds.getFeedEntry('trending'),
      ]
    }

    if (page.key === 'publication') {
      return [
        feeds.getFeedEntry('publication', {
          values: { publication: page.values.publication },
          rawValues,
        }),
        feeds.getFeedEntry('trending'),
      ]
    }

    if (page.key === 'user' || page.key === 'post') {
      const { username } = page.values

      return [
        feeds.getFeedEntry('posts', { values: { username }, rawValues }),
        feeds.getFeedEntry('all-posts', { values: { username }, rawValues }),
        feeds.getFeedEntry('trending'),
      ]
    }

    return [feeds.getFeedEntry('trending')]
  },

  getFeedHint: feeds.getFeedHint,
}
