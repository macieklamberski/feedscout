import { isPresent } from 'trousse'
import { podomatic } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

export type PodomaticUrl = { kind: 'podcast'; show: string }

const feeds = withHintLabels(podomatic.feeds)

export const parsePodomaticUrl = (url: string): PodomaticUrl | undefined => {
  const page = podomatic.pages.readUrl(url)

  if (!page) {
    return
  }

  return { kind: 'podcast', show: page.values.show }
}

export const podomaticHandler: PlatformHandler = {
  match: (url) => {
    return parsePodomaticUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = podomatic.pages.readUrl(url)

    if (!page) {
      return []
    }

    // A show has its own subdomain, where the directory page of the show redirects.
    return [feeds.getFeedEntry('show', { values: page.values, rawValues: page.rawValues })].filter(
      isPresent,
    )
  },

  getFeedHint: feeds.getFeedHint,
}
