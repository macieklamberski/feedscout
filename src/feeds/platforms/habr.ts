import { habr } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: articles, company, hub, news, user.
// Handler needed for: hub-posts.

export type HabrUrl =
  | { kind: 'hub'; language: string; hub: string }
  | { kind: 'user'; language: string; username: string }
  | { kind: 'company'; language: string; company: string }
  | { kind: 'article'; language: string; post: string; company?: string }
  | { kind: 'flow'; language: string; flow: string }
  | { kind: 'home'; language: string }

const feeds = withHintLabels(habr.feeds)

export const parseHabrUrl = (url: string): HabrUrl | undefined => {
  const page = habr.pages.readUrl(url)

  if (!page) {
    return
  }

  // A page without a language prefix is the Russian site.
  const language = page.values.language ?? 'ru'

  if (page.key === 'hub') {
    return { kind: 'hub', language, hub: page.values.hub }
  }

  if (page.key === 'user') {
    return { kind: 'user', language, username: page.values.username }
  }

  if (page.key === 'article') {
    return { kind: 'article', language, post: page.values.post, company: page.values.company }
  }

  if (page.key === 'company') {
    return { kind: 'company', language, company: page.values.company }
  }

  if (page.key === 'flow') {
    return { kind: 'flow', language, flow: page.values.flow }
  }

  return { kind: 'home', language }
}

export const habrHandler: PlatformHandler = {
  match: (url) => {
    return parseHabrUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseHabrUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = habr.pages.readUrl(url)?.rawValues

    if (parsed.kind === 'hub') {
      const params = { language: parsed.language, hub: parsed.hub }

      return [
        feeds.getFeedEntry('hub', { values: params, rawValues }),
        feeds.getFeedEntry('hub-posts', { values: params, rawValues }),
        feeds.getFeedEntry('articles', { values: { language: parsed.language } }),
        feeds.getFeedEntry('news', { values: { language: parsed.language } }),
      ]
    }

    if (parsed.kind === 'user') {
      const params = { language: parsed.language, username: parsed.username }

      return [
        feeds.getFeedEntry('user', { values: params, rawValues }),
        feeds.getFeedEntry('articles', { values: { language: parsed.language } }),
        feeds.getFeedEntry('news', { values: { language: parsed.language } }),
      ]
    }

    if (parsed.kind === 'company') {
      const params = { language: parsed.language, company: parsed.company }

      return [
        feeds.getFeedEntry('company', { values: params, rawValues }),
        feeds.getFeedEntry('articles', { values: { language: parsed.language } }),
        feeds.getFeedEntry('news', { values: { language: parsed.language } }),
      ]
    }

    if (parsed.kind === 'article') {
      const params = { language: parsed.language, post: parsed.post }

      if (parsed.company) {
        return [
          feeds.getFeedEntry('comments', { values: params }),
          feeds.getFeedEntry('company', {
            values: {
              language: parsed.language,
              company: parsed.company,
            },
            rawValues,
          }),
          feeds.getFeedEntry('articles', { values: { language: parsed.language } }),
          feeds.getFeedEntry('news', { values: { language: parsed.language } }),
        ]
      }

      return [
        feeds.getFeedEntry('comments', { values: params }),
        feeds.getFeedEntry('articles', { values: { language: parsed.language } }),
        feeds.getFeedEntry('news', { values: { language: parsed.language } }),
      ]
    }

    if (parsed.kind === 'flow') {
      const params = { language: parsed.language, flow: parsed.flow }

      return [
        feeds.getFeedEntry('flow', { values: params, rawValues }),
        feeds.getFeedEntry('articles', { values: { language: parsed.language } }),
        feeds.getFeedEntry('news', { values: { language: parsed.language } }),
      ]
    }

    return [
      feeds.getFeedEntry('articles', { values: { language: parsed.language } }),
      feeds.getFeedEntry('news', { values: { language: parsed.language } }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
