import { isAnyOf, isLocale } from 'trousse'
import { webtoons } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { digitsRegex } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Handler needed for: series.

export type WebtoonsUrl = {
  kind: 'series'
  language: string
  genre: string
  name: string
  titleNo: string
}

const canvasGenres = ['canvas', 'challenge']

const feeds = withHintLabels(webtoons.feeds)

export const parseWebtoonsUrl = (url: string): WebtoonsUrl | undefined => {
  const page = webtoons.pages.readUrl(url)

  if (!page) {
    return
  }

  const { language, name, titleNo } = page.values

  if (!isLocale(language) || !digitsRegex.test(titleNo)) {
    return
  }

  const genre = page.key === 'canvas' ? 'canvas' : page.values.genre

  return { kind: 'series', language, genre, name, titleNo }
}

export const webtoonsHandler: PlatformHandler = {
  match: (url) => {
    return parseWebtoonsUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseWebtoonsUrl(url)

    if (!parsed) {
      return []
    }

    // Canvas series serve their feed under /challenge/, and an original's feed answers
    // 500 unless its genre and name match the series.
    const genre = isAnyOf(parsed.genre, canvasGenres) ? 'challenge' : parsed.genre

    return [
      feeds.getFeedEntry('series', {
        values: { ...parsed, genre },
        rawValues: webtoons.pages.readUrl(url)?.rawValues,
      }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
