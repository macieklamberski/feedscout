import { openedition } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: documents, issues.
// Handler needed for: reviews.

export type OpeneditionUrl = { kind: 'journal'; journal: string }

const feeds = withHintLabels(openedition.feeds)

export const parseOpeneditionUrl = (url: string): OpeneditionUrl | undefined => {
  const page = openedition.pages.readUrl(url)

  if (!page) {
    return
  }

  return { kind: 'journal', journal: page.values.journal }
}

export const openeditionHandler: PlatformHandler = {
  match: (url) => {
    return parseOpeneditionUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseOpeneditionUrl(url)

    if (!parsed) {
      return []
    }

    const values = { journal: parsed.journal }
    const rawValues = openedition.pages.readUrl(url)?.rawValues

    return [
      feeds.getFeedEntry('documents', { values, rawValues }),
      feeds.getFeedEntry('issues', { values, rawValues }),
      feeds.getFeedEntry('reviews', { values, rawValues }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
