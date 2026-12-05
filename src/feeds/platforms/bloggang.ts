import { bloggang } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

export type BloggangUrl =
  | { kind: 'blog'; username: string }
  | { kind: 'post'; username: string }
  | { kind: 'diary'; username: string }

const feeds = withHintLabels(bloggang.feeds)

// {user}.bloggang.com answers every path with a redirect to the blog on www.
export const parseBloggangUrl = (url: string): BloggangUrl | undefined => {
  const page = bloggang.pages.readUrl(url)

  if (!page) {
    return
  }

  return { kind: page.key, username: page.values.username }
}

export const bloggangHandler: PlatformHandler = {
  match: (url) => {
    return parseBloggangUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseBloggangUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    const rawValues = bloggang.pages.readUrl(url)?.rawValues

    return [page.getFeedEntry('posts', { values: { username: parsed.username }, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
