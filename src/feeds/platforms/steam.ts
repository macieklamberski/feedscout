import { steam } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: daily-deals, group, group-news, new-releases, news, news-collection, weekly-top-sellers.

export type SteamUrl =
  | { kind: 'app'; appId: string }
  | { kind: 'group'; group: string }
  | { kind: 'groupNews'; clanId: string }
  | { kind: 'collection'; collection: string }
  | { kind: 'news' }

const feeds = withHintLabels(steam.feeds)

export const parseSteamUrl = (url: string): SteamUrl | undefined => {
  const page = steam.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'storeApp' || page.key === 'app') {
    return { kind: 'app', appId: page.values.appId }
  }

  if (page.key === 'group') {
    return { kind: 'group', group: page.values.group }
  }

  if (page.key === 'groupNews') {
    return { kind: 'groupNews', clanId: page.values.clanId }
  }

  if (page.key === 'collection') {
    return { kind: 'collection', collection: page.values.collection }
  }

  // The store front and its news hub get the store-wide listings.
  return { kind: 'news' }
}

export const steamHandler: PlatformHandler = {
  match: (url) => {
    return parseSteamUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseSteamUrl(url)

    if (!parsed) {
      return []
    }

    // The store's deals, releases and top sellers need no value from the page, so every store page
    // builds them after its own feeds. A community page is another site.
    if (parsed.kind === 'app') {
      return [
        feeds.getFeedEntry('news', { values: { appId: parsed.appId } }),
        feeds.getFeedEntry('community-news', { values: { game: parsed.appId } }),
        ...(steam.pages.readUrl(url)?.key === 'storeApp'
          ? [
              feeds.getFeedEntry('daily-deals'),
              feeds.getFeedEntry('new-releases'),
              feeds.getFeedEntry('weekly-top-sellers'),
            ]
          : []),
      ]
    }

    if (parsed.kind === 'group') {
      return [
        feeds.getFeedEntry('group', {
          values: { group: parsed.group },
          rawValues: steam.pages.readUrl(url)?.rawValues,
        }),
      ]
    }

    if (parsed.kind === 'groupNews') {
      return [
        feeds.getFeedEntry('group-news', { values: { clanId: parsed.clanId } }),
        feeds.getFeedEntry('daily-deals'),
        feeds.getFeedEntry('new-releases'),
        feeds.getFeedEntry('weekly-top-sellers'),
      ]
    }

    if (parsed.kind === 'collection') {
      return [
        feeds.getFeedEntry('news-collection', {
          values: { collection: parsed.collection },
          rawValues: steam.pages.readUrl(url)?.rawValues,
        }),
        feeds.getFeedEntry('daily-deals'),
        feeds.getFeedEntry('new-releases'),
        feeds.getFeedEntry('weekly-top-sellers'),
      ]
    }

    return [
      feeds.getFeedEntry('daily-deals'),
      feeds.getFeedEntry('new-releases'),
      feeds.getFeedEntry('weekly-top-sellers'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
