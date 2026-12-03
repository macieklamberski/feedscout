import { parseUrl } from 'trousse'
import { livedoorBlog } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getTenantSubdomain } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type LivedoorBlogUrl =
  | { kind: 'blog'; blog: string }
  | { kind: 'category'; blog: string; category: string }

const domains = livedoorBlog.hosts.tenant

const categoryRegex = /^\/archives\/cat_(\d+)\.html$/i

const feeds = withHintLabels(livedoorBlog.feeds)

export const parseLivedoorBlogUrl = (url: string): LivedoorBlogUrl | undefined => {
  // A nested subdomain answers with a self-signed certificate and is no blog.
  const blog = getTenantSubdomain(url, domains)

  if (!blog) {
    return
  }

  const category = parseUrl(url)?.pathname.match(categoryRegex)?.[1]

  if (category) {
    return { kind: 'category', blog, category }
  }

  return { kind: 'blog', blog }
}

export const livedoorBlogHandler: PlatformHandler = {
  match: (url) => {
    return parseLivedoorBlogUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseLivedoorBlogUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    if (parsed.kind === 'category') {
      return [
        page.getFeedEntry('category', { values: { category: parsed.category }, format: 'rdf' }),
        page.getFeedEntry('posts', { format: 'rdf' }),
        page.getFeedEntry('posts', { format: 'atom' }),
      ]
    }

    return [
      page.getFeedEntry('posts', { format: 'rdf' }),
      page.getFeedEntry('posts', { format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
