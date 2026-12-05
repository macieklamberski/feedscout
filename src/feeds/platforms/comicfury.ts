import { comicfury } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: reader.
// Handler needed for: comic.

export type ComicfuryUrl = { kind: 'comic' | 'profile' | 'reader'; comic: string }

const feeds = withHintLabels(comicfury.feeds)

export const parseComicfuryUrl = (url: string): ComicfuryUrl | undefined => {
  const page = comicfury.pages.readUrl(url)

  if (!page) {
    return
  }

  return { kind: page.key, comic: page.values.comic }
}

export const comicfuryHandler: PlatformHandler = {
  match: (url) => {
    return parseComicfuryUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseComicfuryUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    if (parsed.kind === 'comic') {
      return [page.getFeedEntry('comic')]
    }

    const rawValues = comicfury.pages.readUrl(url)?.rawValues

    if (parsed.kind === 'profile') {
      // Every comic answers on thecomicseries.com, whichever of the domains it picked.
      return [page.getFeedEntry('comic', { values: { comic: parsed.comic }, rawValues })]
    }

    return [page.getFeedEntry('reader', { values: { comic: parsed.comic }, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
