import { bitchute } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: channel.

export type BitchuteUrl = { kind: 'channel'; channel: string }

const feeds = withHintLabels(bitchute.feeds)

export const parseBitchuteUrl = (url: string): BitchuteUrl | undefined => {
  const page = bitchute.pages.readUrl(url)

  if (page?.key !== 'channel') {
    return
  }

  return { kind: 'channel', channel: page.values.channel }
}

export const bitchuteHandler: PlatformHandler = {
  match: (url) => {
    return parseBitchuteUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseBitchuteUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = bitchute.pages.readUrl(url)?.rawValues

    return [feeds.getFeedEntry('channel', { values: { channel: parsed.channel }, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
