import { parseUrl } from 'trousse'
import { microblog } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getTenantSubdomain } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: category, posts.
// Handler needed for: archive, photos, podcast.

export type MicroblogUrl =
  | { kind: 'category'; username: string; category: string }
  | { kind: 'archive'; username: string }
  | { kind: 'photos'; username: string }
  | { kind: 'blog'; username: string }

export const domains = microblog.hosts.tenant

const categoryRegex = /^\/categories\/([^/]+)/i
const archiveRegex = /^\/archive(?:\/|$)/i
const photosRegex = /^\/photos(?:\/|$)/i

const feeds = withHintLabels(microblog.feeds)

export const parseMicroblogUrl = (url: string): MicroblogUrl | undefined => {
  const parsedUrl = parseUrl(url)
  const username = getTenantSubdomain(url, domains)

  if (!parsedUrl || !username) {
    return
  }

  const { pathname } = parsedUrl
  const category = pathname.match(categoryRegex)?.[1]

  if (category) {
    return { kind: 'category', username, category }
  }

  if (archiveRegex.test(pathname)) {
    return { kind: 'archive', username }
  }

  if (photosRegex.test(pathname)) {
    return { kind: 'photos', username }
  }

  return { kind: 'blog', username }
}

export const microblogHandler: PlatformHandler = {
  match: (url) => {
    return parseMicroblogUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseMicroblogUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    // The posts, podcast, archive and photos feeds need no value from the page, so every page
    // builds them after its own feeds.
    if (parsed.kind === 'category') {
      const params = { category: parsed.category }

      return [
        page.getFeedEntry('category', { values: params, format: 'rss' }),
        page.getFeedEntry('category', { values: params, format: 'json' }),
        page.getFeedEntry('posts', { format: 'rss' }),
        page.getFeedEntry('posts', { format: 'json' }),
        page.getFeedEntry('podcast', { format: 'rss' }),
        page.getFeedEntry('podcast', { format: 'json' }),
        page.getFeedEntry('archive'),
        page.getFeedEntry('photos'),
      ]
    }

    if (parsed.kind === 'archive') {
      return [
        page.getFeedEntry('archive'),
        page.getFeedEntry('posts', { format: 'rss' }),
        page.getFeedEntry('posts', { format: 'json' }),
        page.getFeedEntry('podcast', { format: 'rss' }),
        page.getFeedEntry('podcast', { format: 'json' }),
        page.getFeedEntry('photos'),
      ]
    }

    if (parsed.kind === 'photos') {
      return [
        page.getFeedEntry('photos'),
        page.getFeedEntry('posts', { format: 'rss' }),
        page.getFeedEntry('posts', { format: 'json' }),
        page.getFeedEntry('podcast', { format: 'rss' }),
        page.getFeedEntry('podcast', { format: 'json' }),
        page.getFeedEntry('archive'),
      ]
    }

    return [
      page.getFeedEntry('posts', { format: 'rss' }),
      page.getFeedEntry('posts', { format: 'json' }),
      page.getFeedEntry('podcast', { format: 'rss' }),
      page.getFeedEntry('podcast', { format: 'json' }),
      page.getFeedEntry('archive'),
      page.getFeedEntry('photos'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
