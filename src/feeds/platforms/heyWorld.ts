import { heyWorld } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

export type HeyWorldUrl = { kind: 'blog'; username: string }

const feeds = withHintLabels(heyWorld.feeds)

export const parseHeyWorldUrl = (url: string): HeyWorldUrl | undefined => {
  const page = heyWorld.pages.readUrl(url)

  if (page?.key !== 'blog') {
    return
  }

  return { kind: 'blog', username: page.values.username }
}

export const heyWorldHandler: PlatformHandler = {
  match: (url) => {
    return parseHeyWorldUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseHeyWorldUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = heyWorld.pages.readUrl(url)?.rawValues

    return [feeds.getFeedEntry('blog', { values: { username: parsed.username }, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
