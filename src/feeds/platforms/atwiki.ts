import { atwiki } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

export type AtwikiUrl = { kind: 'wiki'; wiki: string }

const feeds = withHintLabels(atwiki.feeds)

export const parseAtwikiUrl = (url: string): AtwikiUrl | undefined => {
  const page = atwiki.pages.readUrl(url)

  if (page?.key !== 'wiki') {
    return
  }

  return { kind: 'wiki', wiki: page.values.wiki }
}

export const atwikiHandler: PlatformHandler = {
  match: (url) => {
    return parseAtwikiUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseAtwikiUrl(url)

    if (!parsed) {
      return []
    }

    const values = { wiki: parsed.wiki }
    const rawValues = atwiki.pages.readUrl(url)?.rawValues

    return [
      feeds.getFeedEntry('updated-pages', { values, rawValues, format: 'rdf' }),
      feeds.getFeedEntry('updated-pages', { values, rawValues, format: 'atom' }),
      feeds.getFeedEntry('new-pages', { values, rawValues, format: 'rdf' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
