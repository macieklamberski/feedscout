import { postype } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

// A channel subdomain redirects to www.postype.com/@{channel}.
export type PostypeUrl =
  | { kind: 'channel'; channel: string }
  | { kind: 'post'; channel: string }
  | { kind: 'subdomain'; channel: string }

const feeds = withHintLabels(postype.feeds)

export const parsePostypeUrl = (url: string): PostypeUrl | undefined => {
  const page = postype.pages.readUrl(url)

  if (!page) {
    return
  }

  return { kind: page.key, channel: page.values.channel }
}

export const postypeHandler: PlatformHandler = {
  match: (url) => {
    return parsePostypeUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parsePostypeUrl(url)

    if (!parsed) {
      return []
    }

    if (parsed.kind === 'subdomain') {
      const page = feeds.forSite(url)

      if (!page) {
        return []
      }

      return [page.getFeedEntry('posts')]
    }

    return [
      feeds.getFeedEntry('posts', {
        values: { channel: parsed.channel },
        rawValues: postype.pages.readUrl(url)?.rawValues,
      }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
