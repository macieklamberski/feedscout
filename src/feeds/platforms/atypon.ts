import { atypon } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Unmeasured, bot wall.

export type AtyponUrl = { kind: 'journal'; code: string; isWiley: boolean }

const feeds = withHintLabels(atypon.feeds)

export const parseAtyponUrl = (url: string): AtyponUrl | undefined => {
  const page = atypon.pages.readUrl(url)

  if (!page) {
    return
  }

  return { kind: 'journal', code: page.values.code, isWiley: page.key === 'wiley-journal' }
}

export const atyponHandler: PlatformHandler = {
  match: (url) => {
    return parseAtyponUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseAtyponUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    const rawValues = atypon.pages.readUrl(url)?.rawValues

    if (parsed.isWiley) {
      return [
        page.getFeedEntry('journal', { values: { code: parsed.code }, rawValues, format: 'rss' }),
        page.getFeedEntry('ahead-of-print', {
          values: { code: parsed.code },
          rawValues,
          format: 'rdf',
        }),
        page.getFeedEntry('most-cited', {
          values: { code: parsed.code },
          rawValues,
          format: 'rss',
        }),
      ]
    }

    return [
      page.getFeedEntry('journal', { values: { code: parsed.code }, rawValues, format: 'rdf' }),
      page.getFeedEntry('ahead-of-print', {
        values: { code: parsed.code },
        rawValues,
        format: 'rdf',
      }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
