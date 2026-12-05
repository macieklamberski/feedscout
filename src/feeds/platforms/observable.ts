import { observable } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: collection, notebooks, recent, trending.

export type ObservableUrl =
  | { kind: 'user'; owner: string }
  | { kind: 'collection'; owner: string; collection: string }
  | { kind: 'recent' }
  | { kind: 'trending' }

export const hosts = observable.hosts.exact

const feeds = withHintLabels(observable.feeds)

export const parseObservableUrl = (url: string): ObservableUrl | undefined => {
  const page = observable.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'collection') {
    return { kind: 'collection', owner: page.values.owner, collection: page.values.collection }
  }

  if (page.key === 'user') {
    return { kind: 'user', owner: page.values.owner }
  }

  return { kind: page.key }
}

export const observableHandler: PlatformHandler = {
  match: (url) => {
    return parseObservableUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseObservableUrl(url)

    if (!parsed) {
      return []
    }

    // The recent and trending feeds need no value from the page, so every page builds them after
    // its own feeds.
    if (parsed.kind === 'recent') {
      return [feeds.getFeedEntry('recent'), feeds.getFeedEntry('trending')]
    }

    if (parsed.kind === 'trending') {
      return [feeds.getFeedEntry('trending'), feeds.getFeedEntry('recent')]
    }

    const rawValues = observable.pages.readUrl(url)?.rawValues

    if (parsed.kind === 'collection') {
      const values = { owner: parsed.owner, collection: parsed.collection }

      return [
        feeds.getFeedEntry('collection', { values, rawValues }),
        feeds.getFeedEntry('recent'),
        feeds.getFeedEntry('trending'),
      ]
    }

    return [
      feeds.getFeedEntry('notebooks', { values: { owner: parsed.owner }, rawValues }),
      feeds.getFeedEntry('recent'),
      feeds.getFeedEntry('trending'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
