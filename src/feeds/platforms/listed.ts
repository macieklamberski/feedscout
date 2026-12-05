import { listed } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

export type ListedUrl = { kind: 'blog'; username: string }

const feeds = withHintLabels(listed.feeds)

export const parseListedUrl = (url: string): ListedUrl | undefined => {
  const page = listed.pages.readUrl(url)

  if (page?.key !== 'blog') {
    return
  }

  return { kind: 'blog', username: page.values.username }
}

export const listedHandler: PlatformHandler = {
  match: (url) => {
    return parseListedUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseListedUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = listed.pages.readUrl(url)?.rawValues

    return [feeds.getFeedEntry('blog', { values: { username: parsed.username }, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
