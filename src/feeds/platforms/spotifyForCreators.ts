import { spotifyForCreators } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type SpotifyForCreatorsPage = { kind: 'show'; stationId: string }

const feeds = withHintLabels(spotifyForCreators.feeds)

const readStationId = (href: string | undefined): string | undefined => {
  const page = spotifyForCreators.pages.readUrl(href ?? '')

  if (page?.key !== 'station') {
    return
  }

  return page.values.stationId
}

export const getSpotifyForCreatorsPage = (
  url: string,
  content: string | undefined,
): SpotifyForCreatorsPage | undefined => {
  // The alternate link omits `/s/` and ends on HTML, and a show without RSS answers 404 on `/s/`.
  // Only 2 of the 4 shows measured also show a visible `/s/` link, which generic discovery reads,
  // so the block above holds for those shows alone.
  const feedLink = findElement(content, (element) => {
    return readStationId(element.attribs.href) !== undefined
  })
  const stationId = readStationId(feedLink?.attribs.href)

  if (spotifyForCreators.pages.readUrl(url)?.key !== 'show' || !stationId) {
    return
  }

  return { kind: 'show', stationId }
}

export const spotifyForCreatorsHandler: PlatformHandler = {
  match: (url) => {
    return spotifyForCreators.pages.readUrl(url)?.key === 'show'
  },

  resolve: (url, { content } = {}) => {
    const page = getSpotifyForCreatorsPage(url, content)

    if (!page) {
      return []
    }

    return [feeds.getFeedEntry('podcast', { values: { stationId: page.stationId } })]
  },

  getFeedHint: feeds.getFeedHint,
}
