import { parseUrl } from 'trousse'
import { hatenablog } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getTenantSubdomain } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type HatenablogUrl =
  | { kind: 'category'; category: string }
  | { kind: 'author'; author: string }
  | { kind: 'blog' }

const domains = hatenablog.hosts.tenant

const feeds = withHintLabels(hatenablog.feeds)

export const parseHatenablogUrl = (url: string): HatenablogUrl | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  if (!getTenantSubdomain(parsedUrl, domains)) {
    return
  }

  const page = hatenablog.pages.readUrl(url)

  if (page?.key === 'category') {
    return { kind: 'category', category: page.values.category }
  }

  if (page?.key === 'author') {
    return { kind: 'author', author: page.values.author }
  }

  return { kind: 'blog' }
}

export const hatenablogHandler: PlatformHandler = {
  match: (url) => {
    return parseHatenablogUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseHatenablogUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    const rawValues = hatenablog.pages.readUrl(url)?.rawValues

    if (parsed.kind === 'category') {
      const params = { category: parsed.category }

      return [
        page.getFeedEntry('category', { values: params, rawValues, format: 'rss' }),
        page.getFeedEntry('category', { values: params, rawValues, format: 'atom' }),
        page.getFeedEntry('posts', { format: 'rss' }),
        page.getFeedEntry('posts', { format: 'atom' }),
      ]
    }

    if (parsed.kind === 'author') {
      const params = { author: parsed.author }

      return [
        page.getFeedEntry('author', { values: params, rawValues, format: 'rss' }),
        page.getFeedEntry('author', { values: params, rawValues, format: 'atom' }),
        page.getFeedEntry('posts', { format: 'rss' }),
        page.getFeedEntry('posts', { format: 'atom' }),
      ]
    }

    return [
      page.getFeedEntry('posts', { format: 'rss' }),
      page.getFeedEntry('posts', { format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
