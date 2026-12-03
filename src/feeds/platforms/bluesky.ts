import { isHostOf } from 'trousse'
import { bluesky } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

export type BlueskyUrl = { kind: 'profile'; handle: string }

const hosts = bluesky.hosts.exact

const feeds = withHintLabels(bluesky.feeds)

export const parseBlueskyUrl = (url: string): BlueskyUrl | undefined => {
  if (!isHostOf(url, hosts)) {
    return
  }

  const page = bluesky.pages.readUrl(url)

  if (page?.key !== 'profile') {
    return
  }

  return { kind: 'profile', handle: page.values.handle }
}

export const blueskyHandler: PlatformHandler = {
  match: (url) => {
    return parseBlueskyUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseBlueskyUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = bluesky.pages.readUrl(url)?.rawValues

    return [feeds.getFeedEntry('posts', { values: { handle: parsed.handle }, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
