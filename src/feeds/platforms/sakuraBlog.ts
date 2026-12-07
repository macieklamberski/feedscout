import { sakuraBlog } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(sakuraBlog.feeds)

export const sakuraBlogHandler: PlatformHandler = {
  match: (url) => {
    return sakuraBlog.pages.readUrl(url)?.key === 'blog'
  },

  resolve: (url) => {
    const page = feeds.forSite(url)

    if (sakuraBlog.pages.readUrl(url)?.key !== 'blog' || !page) {
      return []
    }

    // A blog on the classic engine serves index20.rdf and a redesigned one rss.xml, and the page
    // does not say which.
    const classicUrl = page.getFeedUrl('posts', { format: 'rss' }) ?? []
    const redesignUrl = page.getFeedUrl('posts', { format: 'rss', variant: 'redesign' }) ?? []

    return [
      { ...page.getFeedEntry('posts', { format: 'rss' }), uri: [classicUrl, redesignUrl].flat() },
      page.getFeedEntry('posts', { format: 'rdf' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
