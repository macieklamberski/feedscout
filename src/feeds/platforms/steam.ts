import { steam } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: daily-deals, group, group-news, new-releases, news, news-collection, weekly-top-sellers.

const feeds = withHintLabels(steam.feeds)

export const steamHandler: PlatformHandler = {
  match: (url) => {
    return steam.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = steam.pages.readUrl(url)

    if (!page) {
      return []
    }

    // The store's deals, releases and top sellers need no value from the page, so every store page
    // builds them after its own feeds. A community page is another site.
    if (page.key === 'storeApp') {
      return [
        feeds.getFeedEntry('news', { values: { appId: page.values.appId } }),
        feeds.getFeedEntry('community-news', { values: { game: page.values.appId } }),
        feeds.getFeedEntry('daily-deals'),
        feeds.getFeedEntry('new-releases'),
        feeds.getFeedEntry('weekly-top-sellers'),
      ]
    }

    if (page.key === 'app') {
      return [
        feeds.getFeedEntry('news', { values: { appId: page.values.appId } }),
        feeds.getFeedEntry('community-news', { values: { game: page.values.appId } }),
      ]
    }

    if (page.key === 'group') {
      return [
        feeds.getFeedEntry('group', {
          values: { group: page.values.group },
          rawValues: page.rawValues,
        }),
      ]
    }

    if (page.key === 'groupNews') {
      return [
        feeds.getFeedEntry('group-news', { values: { clanId: page.values.clanId } }),
        feeds.getFeedEntry('daily-deals'),
        feeds.getFeedEntry('new-releases'),
        feeds.getFeedEntry('weekly-top-sellers'),
      ]
    }

    if (page.key === 'collection') {
      return [
        feeds.getFeedEntry('news-collection', {
          values: { collection: page.values.collection },
          rawValues: page.rawValues,
        }),
        feeds.getFeedEntry('daily-deals'),
        feeds.getFeedEntry('new-releases'),
        feeds.getFeedEntry('weekly-top-sellers'),
      ]
    }

    // The store front and its news hub get the store-wide listings.
    return [
      feeds.getFeedEntry('daily-deals'),
      feeds.getFeedEntry('new-releases'),
      feeds.getFeedEntry('weekly-top-sellers'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
