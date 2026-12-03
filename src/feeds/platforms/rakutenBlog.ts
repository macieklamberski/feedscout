import { rakutenBlog } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

export type RakutenBlogUrl = { kind: 'blog'; username: string }

const feeds = withHintLabels(rakutenBlog.feeds)

export const parseRakutenBlogUrl = (url: string): RakutenBlogUrl | undefined => {
  const page = rakutenBlog.pages.readUrl(url)

  if (page?.key !== 'blog') {
    return
  }

  return { kind: 'blog', username: page.values.username }
}

export const rakutenBlogHandler: PlatformHandler = {
  match: (url) => {
    return parseRakutenBlogUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseRakutenBlogUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = rakutenBlog.pages.readUrl(url)?.rawValues

    return [feeds.getFeedEntry('posts', { values: { username: parsed.username }, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
