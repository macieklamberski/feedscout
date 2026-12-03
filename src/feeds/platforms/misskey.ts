import { misskey } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasAnyMeta, hasElementWithId, hasMarker } from '../../common/utils.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: posts.

export type MisskeyUrl = { kind: 'profile'; username: string }

const feeds = withHintLabels(misskey.feeds)

const metaMarkers: Array<[string, string]> = [
  ['application-name', 'Misskey'],
  ['application-name', 'Sharkey'], // Fork, same feed routes
]

export const isMisskeyHtml = (content: string): boolean => {
  return hasElementWithId(content, 'misskey_meta') || hasAnyMeta(content, metaMarkers)
}

export const parseMisskeyUrl = (url: string): MisskeyUrl | undefined => {
  const page = misskey.pages.readUrl(url, { isAnyHost: true })

  if (!page) {
    return
  }

  return { kind: 'profile', username: page.values.username }
}

export const misskeyHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (!hasMarker(content, headers, { html: isMisskeyHtml }, url)) {
      return false
    }

    return parseMisskeyUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseMisskeyUrl(url)
    const pageFeeds = feeds.forSite(url)

    if (!parsed || !pageFeeds) {
      return []
    }

    const values = { username: parsed.username }
    const rawValues = misskey.pages.readUrl(url, { isAnyHost: true })?.rawValues

    return [
      pageFeeds.getFeedEntry('posts', { values, rawValues, format: 'atom' }),
      pageFeeds.getFeedEntry('posts', { values, rawValues, format: 'rss' }),
      pageFeeds.getFeedEntry('posts', { values, rawValues, format: 'json' }),
    ]
  },
}
