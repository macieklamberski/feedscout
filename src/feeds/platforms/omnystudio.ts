import { omnystudio } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

export type OmnystudioUrl =
  | { kind: 'show'; show: string }
  | { kind: 'playlist'; show: string; playlist: string }

const feeds = withHintLabels(omnystudio.feeds)

export const parseOmnystudioUrl = (url: string): OmnystudioUrl | undefined => {
  const page = omnystudio.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'playlist') {
    return { kind: 'playlist', show: page.values.show, playlist: page.values.playlist }
  }

  return { kind: 'show', show: page.values.show }
}

export const omnystudioHandler: PlatformHandler = {
  match: (url) => {
    return parseOmnystudioUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseOmnystudioUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = omnystudio.pages.readUrl(url)?.rawValues

    // Playlist page: omny.fm/shows/{show}/playlists/{playlist}.
    if (parsed.kind === 'playlist') {
      return [
        feeds.getFeedEntry('playlist', {
          values: { show: parsed.show, playlist: parsed.playlist },
          rawValues,
        }),
        feeds.getFeedEntry('show', { values: { show: parsed.show }, rawValues }),
      ]
    }

    return [feeds.getFeedEntry('show', { values: { show: parsed.show }, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
