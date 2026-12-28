import { lichess } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(lichess.feeds)

export const lichessHandler: PlatformHandler = {
  match: (url) => {
    const page = lichess.pages.readUrl(url)

    // Every other page links only the site-wide updates feed, the platform's own news.
    return page !== undefined && page.key !== 'topic'
  },

  resolve: (url) => {
    const page = lichess.pages.readUrl(url)

    if (!page || page.key === 'topic') {
      return []
    }

    // A profile, the user's blog and its posts: /@/{user}, /@/{user}/blog and
    // /@/{user}/blog/{slug}/{id}.
    if (page.key === 'blog') {
      return [feeds.getFeedEntry('blog', { values: page.values, rawValues: page.rawValues })]
    }

    if (page.key === 'community') {
      return [feeds.getFeedEntry('community', { values: page.values, rawValues: page.rawValues })]
    }

    // Lichess redirects /blog and the old /blog/{id}/{slug} post URLs to the @/Lichess blog.
    return [feeds.getFeedEntry('blog', { variant: 'official' })]
  },

  getFeedHint: feeds.getFeedHint,
}
