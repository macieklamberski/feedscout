import { execOn } from 'trousse'
import { ivoox } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: podcast.

export type IvooxPage = { kind: 'podcast' | 'episode'; podcastId: string }

// An episode page names its show's url in the JSON-LD `partOfSeries`, among links to other shows.
const partOfSeriesRegex = /"partOfSeries":\{[^{}]*?"(?:url|@id)":"([^"]+)"/

const feeds = withHintLabels(ivoox.feeds)

export const getIvooxPage = (url: string, content: string | undefined): IvooxPage | undefined => {
  const page = ivoox.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'podcast') {
    return { kind: 'podcast', podcastId: page.values.podcastId }
  }

  const seriesUrl = execOn(partOfSeriesRegex, content)?.[1]
  const series = ivoox.pages.readUrl(seriesUrl ?? '')

  if (series?.key !== 'podcast') {
    return
  }

  return { kind: 'episode', podcastId: series.values.podcastId }
}

export const ivooxHandler: PlatformHandler = {
  match: (url) => {
    return ivoox.pages.readUrl(url) !== undefined
  },

  resolve: (url, { content } = {}) => {
    const page = getIvooxPage(url, content)

    if (!page) {
      return []
    }

    return [feeds.getFeedEntry('podcast', { values: { podcastId: page.podcastId } })]
  },

  getFeedHint: feeds.getFeedHint,
}
