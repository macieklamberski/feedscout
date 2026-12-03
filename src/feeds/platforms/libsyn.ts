import { libsyn } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

export type LibsynUrl =
  | { kind: 'feed'; showId: string }
  | { kind: 'site'; showId: string }
  | { kind: 'podcast'; slug: string }

const feeds = withHintLabels(libsyn.feeds)

export const parseLibsynUrl = (url: string): LibsynUrl | undefined => {
  const page = libsyn.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'podcast') {
    return { kind: 'podcast', slug: page.values.slug }
  }

  return { kind: page.key, showId: page.values.showId }
}

export const libsynHandler: PlatformHandler = {
  match: (url) => {
    return parseLibsynUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseLibsynUrl(url)

    if (!parsed) {
      return []
    }

    if (parsed.kind === 'feed' || parsed.kind === 'site') {
      const rawValues = libsyn.pages.readUrl(url)?.rawValues

      return [feeds.getFeedEntry('podcast', { values: { showId: parsed.showId }, rawValues })]
    }

    const page = feeds.forSite(url)

    if (!page) {
      return []
    }

    return [page.getFeedEntry('podcast')]
  },

  getFeedHint: feeds.getFeedHint,
}
