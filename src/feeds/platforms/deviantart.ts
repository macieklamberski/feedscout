import { deviantart } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: deviations, favorites, gallery.

export type DeviantartUrl =
  | { kind: 'tag'; tag: string }
  | { kind: 'favourites'; username: string }
  | { kind: 'folder'; username: string; folderId: string }
  | { kind: 'journal'; username: string }
  | { kind: 'profile'; username: string }
  | { kind: 'dailyDeviations' }

const feeds = withHintLabels(deviantart.feeds)

export const parseDeviantartUrl = (url: string): DeviantartUrl | undefined => {
  const page = deviantart.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'dailyDeviations') {
    return { kind: 'dailyDeviations' }
  }

  if (page.key === 'tag') {
    return { kind: 'tag', tag: page.values.tag }
  }

  if (page.key === 'folder') {
    return { kind: 'folder', username: page.values.username, folderId: page.values.folderId }
  }

  return { kind: page.key, username: page.values.username }
}

export const deviantartHandler: PlatformHandler = {
  match: (url) => {
    return parseDeviantartUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseDeviantartUrl(url)

    if (!parsed) {
      return []
    }

    if (parsed.kind === 'dailyDeviations' || parsed.kind === 'tag') {
      return []
    }

    const rawValues = deviantart.pages.readUrl(url)?.rawValues

    if (parsed.kind === 'favourites') {
      return [feeds.getFeedEntry('favorites', { values: { username: parsed.username }, rawValues })]
    }

    if (parsed.kind === 'folder') {
      const params = { username: parsed.username, folderId: parsed.folderId }

      return [feeds.getFeedEntry('gallery', { values: params, rawValues })]
    }

    if (parsed.kind === 'journal') {
      return [feeds.getFeedEntry('journal', { values: { username: parsed.username }, rawValues })]
    }

    return [feeds.getFeedEntry('deviations', { values: { username: parsed.username }, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
