import { myanimelist } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: anime, blog, featured, manga, news, recently-read, recently-watched.

export const hosts = myanimelist.hosts.exact

const feeds = withHintLabels(myanimelist.feeds)

export const myanimelistHandler: PlatformHandler = {
  match: (url) => {
    return myanimelist.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = myanimelist.pages.readUrl(url)

    if (!page) {
      return []
    }

    // The news and featured articles feeds need no value from the page, so every page builds them
    // after its own feeds.
    if (page.key === 'news') {
      return [feeds.getFeedEntry('news'), feeds.getFeedEntry('featured')]
    }

    if (page.key === 'featured') {
      return [feeds.getFeedEntry('featured'), feeds.getFeedEntry('news')]
    }

    const { username } = page.values
    const { rawValues } = page

    return [
      feeds.getFeedEntry('anime', { values: { username }, rawValues }),
      feeds.getFeedEntry('manga', { values: { username }, rawValues }),
      feeds.getFeedEntry('recently-watched', { values: { username }, rawValues }),
      feeds.getFeedEntry('recently-read', { values: { username }, rawValues }),
      feeds.getFeedEntry('blog', { values: { username }, rawValues }),
      feeds.getFeedEntry('news'),
      feeds.getFeedEntry('featured'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
