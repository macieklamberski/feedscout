import { decodeSegment, isHostOf, parseUrl } from 'trousse'
import { odysee } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hexRegex } from '../../common/utils.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: videos.

export type OdyseeUrl = { kind: 'channel'; name: string; claimId?: string }

export const hosts = odysee.hosts.exact

const channelRegex = /^\/@(?<name>[^/:]+)(?::(?<claimId>[^/]+))?/

const feeds = withHintLabels(odysee.feeds)

export const parseOdyseeUrl = (url: string): OdyseeUrl | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl || !isHostOf(parsedUrl, hosts)) {
    return
  }

  // Odysee's share code percent-encodes the path, `@` and `:` included.
  const pathname = decodeSegment(parsedUrl.pathname)
  const groups = pathname?.match(channelRegex)?.groups

  if (!groups?.name) {
    return
  }

  const { name, claimId } = groups

  if (claimId !== undefined && !hexRegex.test(claimId)) {
    return
  }

  return { kind: 'channel', name, claimId }
}

export const odyseeHandler: PlatformHandler = {
  // The feed answers "Invalid URL" for a channel without its claim ID.
  match: (url) => {
    return parseOdyseeUrl(url)?.claimId !== undefined
  },

  resolve: (url) => {
    const parsed = parseOdyseeUrl(url)

    if (!parsed?.claimId) {
      return []
    }

    return [
      feeds.getFeedEntry('videos', { values: { name: parsed.name, claimId: parsed.claimId } }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
