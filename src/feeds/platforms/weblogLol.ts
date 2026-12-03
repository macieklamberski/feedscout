import { weblogLol } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getTenantSubdomain } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type WeblogLolUrl = { kind: 'blog' }

const domains = weblogLol.hosts.tenant

const feeds = withHintLabels(weblogLol.feeds)

export const parseWeblogLolUrl = (url: string): WeblogLolUrl | undefined => {
  if (!getTenantSubdomain(url, domains)) {
    return
  }

  return { kind: 'blog' }
}

export const weblogLolHandler: PlatformHandler = {
  match: (url) => {
    return parseWeblogLolUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = feeds.forSite(url)

    if (!parseWeblogLolUrl(url) || !page) {
      return []
    }

    // The http spellings redirect to the blog's https home page, not to the feed.
    const params = { scheme: 'https' }

    return [
      page.getFeedEntry('posts', { values: params, format: 'rss' }),
      page.getFeedEntry('posts', { values: params, format: 'atom' }),
      page.getFeedEntry('posts', { values: params, format: 'json' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
