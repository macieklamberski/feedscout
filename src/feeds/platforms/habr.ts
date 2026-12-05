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

    // A page without a language prefix is the Russian site.
    const language = page.values.language ?? 'ru'
    const { rawValues } = page

    if (page.key === 'hub') {
      const params = { language, hub: page.values.hub }

      return [
        feeds.getFeedEntry('hub', { values: params, rawValues }),
        feeds.getFeedEntry('hub-posts', { values: params, rawValues }),
        feeds.getFeedEntry('articles', { values: { language } }),
        feeds.getFeedEntry('news', { values: { language } }),
      ]
    }

    if (page.key === 'user') {
      const params = { language, username: page.values.username }

      return [
        feeds.getFeedEntry('user', { values: params, rawValues }),
        feeds.getFeedEntry('articles', { values: { language } }),
        feeds.getFeedEntry('news', { values: { language } }),
      ]
    }

    if (page.key === 'company') {
      const params = { language, company: page.values.company }

      return [
        feeds.getFeedEntry('company', { values: params, rawValues }),
        feeds.getFeedEntry('articles', { values: { language } }),
        feeds.getFeedEntry('news', { values: { language } }),
      ]
    }

    if (page.key === 'article') {
      const params = { language, post: page.values.post }

      if (page.values.company) {
        return [
          feeds.getFeedEntry('comments', { values: params }),
          feeds.getFeedEntry('company', {
            values: {
              language,
              company: page.values.company,
            },
            rawValues,
          }),
          feeds.getFeedEntry('articles', { values: { language } }),
          feeds.getFeedEntry('news', { values: { language } }),
        ]
      }

      return [
        feeds.getFeedEntry('comments', { values: params }),
        feeds.getFeedEntry('articles', { values: { language } }),
        feeds.getFeedEntry('news', { values: { language } }),
      ]
    }

    if (page.key === 'flow') {
      const params = { language, flow: page.values.flow }

      return [
        feeds.getFeedEntry('flow', { values: params, rawValues }),
        feeds.getFeedEntry('articles', { values: { language } }),
        feeds.getFeedEntry('news', { values: { language } }),
      ]
    }

    return [
      feeds.getFeedEntry('articles', { values: { language } }),
      feeds.getFeedEntry('news', { values: { language } }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
