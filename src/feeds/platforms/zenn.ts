import { zenn } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: posts, publication, topic, trending.
// Handler needed for: all-posts.

export type ZennUrl =
  | { kind: 'user'; username: string }
  | { kind: 'post'; username: string }
  | { kind: 'topic'; topic: string }
  | { kind: 'publication'; publication: string }
  | { kind: 'home' }

export const hosts = zenn.hosts.exact

const feeds = withHintLabels(zenn.feeds)

export const parseZennUrl = (url: string): ZennUrl | undefined => {
  const page = zenn.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'topic') {
    return { kind: 'topic', topic: page.values.topic }
  }

  if (page.key === 'publication') {
    return { kind: 'publication', publication: page.values.publication }
  }

  if (page.key === 'home') {
    return { kind: 'home' }
  }

  return { kind: page.key, username: page.values.username }
}

export const zennHandler: PlatformHandler = {
  match: (url) => {
    return parseZennUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseZennUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = zenn.pages.readUrl(url)?.rawValues

    // The trending feed needs no value from the page, so every page builds it after its own feeds.
    if (parsed.kind === 'topic') {
      return [
        feeds.getFeedEntry('topic', { values: { topic: parsed.topic }, rawValues }),
        feeds.getFeedEntry('trending'),
      ]
    }

    if (parsed.kind === 'publication') {
      return [
        feeds.getFeedEntry('publication', {
          values: { publication: parsed.publication },
          rawValues,
        }),
        feeds.getFeedEntry('trending'),
      ]
    }

    if (parsed.kind === 'user' || parsed.kind === 'post') {
      return [
        feeds.getFeedEntry('posts', { values: { username: parsed.username }, rawValues }),
        feeds.getFeedEntry('all-posts', { values: { username: parsed.username }, rawValues }),
        feeds.getFeedEntry('trending'),
      ]
    }

    return [feeds.getFeedEntry('trending')]
  },

  getFeedHint: feeds.getFeedHint,
}
