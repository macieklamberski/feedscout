import { parsiblog } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

export type ParsiblogUrl = { kind: 'blog'; blog: string }

const feeds = withHintLabels(parsiblog.feeds)

export const parseParsiblogUrl = (url: string): ParsiblogUrl | undefined => {
  const page = parsiblog.pages.readUrl(url)

  if (!page) {
    return
  }

  return { kind: 'blog', blog: page.values.blog }
}

export const parsiblogHandler: PlatformHandler = {
  match: (url) => {
    return parseParsiblogUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseParsiblogUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    // Every page, on either domain, links its feeds on {blog}.ParsiBlog.com.
    const params = { blog: parsed.blog }

    return [
      page.getFeedEntry('posts', { values: params, format: 'rss' }),
      page.getFeedEntry('posts', { values: params, format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
