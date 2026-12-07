import { habr } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: articles, company, hub, news, user.
// Handler needed for: hub-posts.

const feeds = withHintLabels(habr.feeds)

export const habrHandler: PlatformHandler = {
  match: (url) => {
    return habr.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = habr.pages.readUrl(url)

    if (!page) {
      return []
    }

    const { rawValues } = page

    if (page.key === 'hub') {
      const params = { hub: page.values.hub }

      return [
        feeds.getFeedEntry('hub', { values: params, rawValues }),
        feeds.getFeedEntry('hub-posts', { values: params, rawValues }),
        feeds.getFeedEntry('articles'),
        feeds.getFeedEntry('news'),
      ]
    }

    if (page.key === 'user') {
      const params = { username: page.values.username }

      return [
        feeds.getFeedEntry('user', { values: params, rawValues }),
        feeds.getFeedEntry('articles'),
        feeds.getFeedEntry('news'),
      ]
    }

    if (page.key === 'company') {
      const params = { company: page.values.company }

      return [
        feeds.getFeedEntry('company', { values: params, rawValues }),
        feeds.getFeedEntry('articles'),
        feeds.getFeedEntry('news'),
      ]
    }

    if (page.key === 'article') {
      const params = { post: page.values.post }

      if (page.values.company) {
        return [
          feeds.getFeedEntry('comments', { values: params }),
          feeds.getFeedEntry('company', {
            values: { company: page.values.company },
            rawValues,
          }),
          feeds.getFeedEntry('articles'),
          feeds.getFeedEntry('news'),
        ]
      }

      return [
        feeds.getFeedEntry('comments', { values: params }),
        feeds.getFeedEntry('articles'),
        feeds.getFeedEntry('news'),
      ]
    }

    if (page.key === 'flow') {
      const params = { flow: page.values.flow }

      return [
        feeds.getFeedEntry('flow', { values: params, rawValues }),
        feeds.getFeedEntry('articles'),
        feeds.getFeedEntry('news'),
      ]
    }

    return [feeds.getFeedEntry('articles'), feeds.getFeedEntry('news')]
  },

  getFeedHint: feeds.getFeedHint,
}
