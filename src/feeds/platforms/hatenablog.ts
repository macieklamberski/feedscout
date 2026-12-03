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

const categoryRegex = /^\/archive\/category\/([^/]+)/i
const authorRegex = /^\/archive\/author\/([^/]+)/i

const feeds = withHintLabels(hatenablog.feeds)

export const parseHatenablogUrl = (url: string): HatenablogUrl | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  if (!getTenantSubdomain(parsedUrl, domains)) {
    return
  }

  const { pathname } = parsedUrl
  const category = pathname.match(categoryRegex)?.[1]

  if (category) {
    return { kind: 'category', category }
  }

  const author = pathname.match(authorRegex)?.[1]

  if (author) {
    return { kind: 'author', author }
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

    if (parsed.kind === 'category') {
      const params = { category: parsed.category }

      return [
        page.getFeedEntry('category', { values: params, format: 'rss' }),
        page.getFeedEntry('category', { values: params, format: 'atom' }),
        page.getFeedEntry('posts', { format: 'rss' }),
        page.getFeedEntry('posts', { format: 'atom' }),
      ]
    }

    if (parsed.kind === 'author') {
      const params = { author: parsed.author }

      return [
        page.getFeedEntry('author', { values: params, format: 'rss' }),
        page.getFeedEntry('author', { values: params, format: 'atom' }),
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
