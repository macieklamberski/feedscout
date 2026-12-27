import { omnystudio } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

const feeds = withHintLabels(omnystudio.feeds)

export const omnystudioHandler: PlatformHandler = {
  match: (url) => {
    return omnystudio.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = omnystudio.pages.readUrl(url)

    if (!page) {
      return []
    }

    const { values, rawValues } = page

    // Playlist page: omny.fm/shows/{show}/playlists/{playlist}.
    if (page.key === 'playlist') {
      return [
        feeds.getFeedEntry('playlist', { values, rawValues }),
        feeds.getFeedEntry('show', { values, rawValues }),
      ]
    }

    return [feeds.getFeedEntry('show', { values, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
