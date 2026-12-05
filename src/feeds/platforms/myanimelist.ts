import { myanimelist } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: anime, blog, featured, manga, news, recently-read, recently-watched.

export type MyanimelistUrl =
  | { kind: 'profile'; username: string }
  | { kind: 'user'; username: string }
  | { kind: 'news' }
  | { kind: 'featured' }

export const hosts = myanimelist.hosts.exact

const feeds = withHintLabels(myanimelist.feeds)

export const parseMyanimelistUrl = (url: string): MyanimelistUrl | undefined => {
  const page = myanimelist.pages.readUrl(url)

  if (!page) {
    return
  }

  // The profile page itself, while its tabs, lists and history are the user's other pages.
  if (page.key === 'profile' || page.key === 'user') {
    return { kind: page.key, username: page.values.username }
  }

  return { kind: page.key }
}

export const myanimelistHandler: PlatformHandler = {
  match: (url) => {
    return parseMyanimelistUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseMyanimelistUrl(url)

    if (!parsed) {
      return []
    }

    // The news and featured articles feeds need no value from the page, so every page builds them
    // after its own feeds.
    if (parsed.kind === 'news') {
      return [feeds.getFeedEntry('news'), feeds.getFeedEntry('featured')]
    }

    if (parsed.kind === 'featured') {
      return [feeds.getFeedEntry('featured'), feeds.getFeedEntry('news')]
    }

    const { username } = parsed
    const rawValues = myanimelist.pages.readUrl(url)?.rawValues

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
