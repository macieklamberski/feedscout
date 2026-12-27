import { decodePathSegment, isString } from 'trousse'
import { teletype } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: posts.

export type TeletypeUrl = { kind: 'blog'; username: string }

const feeds = withHintLabels(teletype.feeds)

export const parseTeletypeUrl = (url: string): TeletypeUrl | undefined => {
  const page = teletype.pages.readUrl(url)
  const rawUsername = page?.rawValues?.username

  // A malformed escape, as in `@%E0%A4%A`, names no blog.
  if (page?.key !== 'blog' || !isString(rawUsername) || !decodePathSegment(rawUsername)) {
    return
  }

  return { kind: 'blog', username: page.values.username }
}

export const teletypeHandler: PlatformHandler = {
  match: (url) => {
    return parseTeletypeUrl(url) !== undefined
  },

  resolve: (url) => {
    const teletypeUrl = parseTeletypeUrl(url)

    if (!teletypeUrl) {
      return []
    }

    const params = { username: teletypeUrl.username }
    const rawValues = teletype.pages.readUrl(url)?.rawValues

    return [
      feeds.getFeedEntry('posts', { values: params, rawValues, format: 'rss' }),
      feeds.getFeedEntry('posts', { values: params, rawValues, format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
