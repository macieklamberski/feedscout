import { getRegistrableDomain } from 'trousse'
import { seesaa } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: posts.
// Handler adds formats for: posts (rss).

export type SeesaaUrl = { kind: 'blog' }

const feeds = withHintLabels(seesaa.feeds)

export const parseSeesaaUrl = (url: string): SeesaaUrl | undefined => {
  if (seesaa.pages.readUrl(url)?.key !== 'blog') {
    return
  }

  return { kind: 'blog' }
}

export const seesaaHandler: PlatformHandler = {
  match: (url) => {
    return parseSeesaaUrl(url) !== undefined
  },

  resolve: (url) => {
    const domain = getRegistrableDomain(url)
    const page = feeds.forSite(url)

    if (!parseSeesaaUrl(url) || !domain || !page) {
      return []
    }

    // The certificate the blogs share leaves out stablo.jp, so its blogs serve feeds over http.
    // The other domains redirect http to https.
    const params = { scheme: domain === 'stablo.jp' ? 'http' : 'https' }

    return [
      page.getFeedEntry('posts', { values: params, format: 'rss' }),
      page.getFeedEntry('posts', { values: params, format: 'rdf' }),
      page.getFeedEntry('podcast', { values: params, format: 'rss' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
