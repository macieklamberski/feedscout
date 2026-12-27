import { plurk } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: plurks, responses.

export type PlurkUrl = { kind: 'post'; postId: string } | { kind: 'user'; username: string }

const feeds = withHintLabels(plurk.feeds)

export const parsePlurkUrl = (url: string): PlurkUrl | undefined => {
  const page = plurk.pages.readUrl(url)

  if (page?.key === 'post') {
    return { kind: 'post', postId: page.values.postId }
  }

  if (page?.key === 'user') {
    return { kind: 'user', username: page.values.username }
  }
}

export const plurkHandler: PlatformHandler = {
  match: (url) => {
    return parsePlurkUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parsePlurkUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = plurk.pages.readUrl(url)?.rawValues

    if (parsed.kind === 'post') {
      return [feeds.getFeedEntry('responses', { values: { postId: parsed.postId }, rawValues })]
    }

    return [feeds.getFeedEntry('plurks', { values: { username: parsed.username }, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
