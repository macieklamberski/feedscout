import { hautetfort } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getTenantSubdomain } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type HautetfortUrl =
  | { kind: 'blog'; blog: string }
  | { kind: 'category'; blog: string; category: string }

// Business blogs sit under blog.blogspirit-business.com, which comes before its parent so their
// name reads as one label.
const domains = hautetfort.hosts.tenant

const feeds = withHintLabels(hautetfort.feeds)

export const parseHautetfortUrl = (url: string): HautetfortUrl | undefined => {
  const blog = getTenantSubdomain(url, domains)

  if (!blog) {
    return
  }

  const page = hautetfort.pages.readUrl(url)

  if (page?.key === 'category') {
    return { kind: 'category', blog, category: page.values.category }
  }

  return { kind: 'blog', blog }
}

export const hautetfortHandler: PlatformHandler = {
  match: (url) => {
    return parseHautetfortUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseHautetfortUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    // Blog subdomains serve no certificate for their own name, so the feeds stay on http.
    const params = { scheme: 'http' }

    if (parsed.kind === 'category') {
      const values = { ...params, category: parsed.category }
      const rawValues = hautetfort.pages.readUrl(url)?.rawValues

      return [
        page.getFeedEntry('category', { values, rawValues }),
        page.getFeedEntry('posts', { values: params, format: 'atom' }),
        page.getFeedEntry('posts', { values: params, format: 'rss' }),
      ]
    }

    return [
      page.getFeedEntry('posts', { values: params, format: 'atom' }),
      page.getFeedEntry('posts', { values: params, format: 'rss' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
