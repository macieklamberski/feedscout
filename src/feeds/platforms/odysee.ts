import { decodePathSegment, isString } from 'trousse'
import { odysee } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: videos.

export type OdyseeUrl = { kind: 'channel'; name: string; claimId?: string }

export const hosts = odysee.hosts.exact

const feeds = withHintLabels(odysee.feeds)

export const parseOdyseeUrl = (url: string): OdyseeUrl | undefined => {
  const page = odysee.pages.readUrl(url)
  const rawName = page?.rawValues?.name

  // A name with a malformed escape names no channel.
  if (!page || !isString(rawName) || !decodePathSegment(rawName)) {
    return
  }

  return { kind: 'channel', name: page.values.name, claimId: page.values.claimId }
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
      feeds.getFeedEntry('videos', {
        values: { name: parsed.name, claimId: parsed.claimId },
        rawValues: odysee.pages.readUrl(url)?.rawValues,
      }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
