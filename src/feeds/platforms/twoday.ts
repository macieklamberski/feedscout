import { twoday } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getTenantSubdomain } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: posts, topic.
// Handler needed for: commented, summary.

export type TwodayUrl =
  | { kind: 'blog'; blog: string }
  | { kind: 'topic'; blog: string; topic: string }

const domains = twoday.hosts.tenant

const feeds = withHintLabels(twoday.feeds)

export const parseTwodayUrl = (url: string): TwodayUrl | undefined => {
  const blog = getTenantSubdomain(url, domains)

  if (!blog) {
    return
  }

  const page = twoday.pages.readUrl(url)

  if (page?.key === 'topic') {
    return { kind: 'topic', blog, topic: page.values.topic }
  }

  return { kind: 'blog', blog }
}

export const twodayHandler: PlatformHandler = {
  match: (url) => {
    return parseTwodayUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseTwodayUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    if (parsed.kind === 'topic') {
      return [
        page.getFeedEntry('topic', {
          values: { topic: parsed.topic },
          rawValues: twoday.pages.readUrl(url)?.rawValues,
        }),
        page.getFeedEntry('posts'),
        page.getFeedEntry('summary'),
        page.getFeedEntry('comments'),
        page.getFeedEntry('commented'),
      ]
    }

    return [
      page.getFeedEntry('posts'),
      page.getFeedEntry('summary'),
      page.getFeedEntry('comments'),
      page.getFeedEntry('commented'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
