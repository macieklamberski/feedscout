import { hatenaFotolife } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: folder, model, photos, star-friends, stars, tag.
// Handler needed for: recent.

export type HatenaFotolifeUrl =
  | { kind: 'user'; username: string }
  | { kind: 'model'; username: string; model: string }
  | { kind: 'folder'; username: string; folder: string }
  | { kind: 'tag'; username: string; tag: string }
  | { kind: 'favorite'; username: string }
  | { kind: 'starfriends'; username: string }
  | { kind: 'userlist' }
  | { kind: 'siteModel'; model: string }
  | { kind: 'focalLength'; focalLength: string }
  | { kind: 'color'; color: string }

const feeds = withHintLabels(hatenaFotolife.feeds)

export const parseHatenaFotolifeUrl = (url: string): HatenaFotolifeUrl | undefined => {
  const page = hatenaFotolife.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'userlist') {
    return { kind: 'userlist' }
  }

  if (page.key === 'site-model') {
    return { kind: 'siteModel', model: page.values.model }
  }

  if (page.key === 'focal-length') {
    return { kind: 'focalLength', focalLength: page.values.focalLength }
  }

  if (page.key === 'color') {
    return { kind: 'color', color: page.values.color }
  }

  const { username } = page.values

  if (page.key === 'tag') {
    return { kind: 'tag', username, tag: page.values.tag }
  }

  if (page.key === 'favorite') {
    return { kind: 'favorite', username }
  }

  if (page.key === 'star-friends') {
    return { kind: 'starfriends', username }
  }

  if (page.key === 'folder') {
    return { kind: 'folder', username, folder: page.values.folder }
  }

  if (page.key === 'model') {
    return { kind: 'model', username, model: page.values.model }
  }

  // Photo pages and the user feed fall back to the user.
  return { kind: 'user', username }
}

export const hatenaFotolifeHandler: PlatformHandler = {
  match: (url) => {
    return parseHatenaFotolifeUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseHatenaFotolifeUrl(url)

    if (!parsed) {
      return []
    }

    if (parsed.kind === 'userlist') {
      return [feeds.getFeedEntry('recent')]
    }

    const rawValues = hatenaFotolife.pages.readUrl(url)?.rawValues

    // A listing page links its feed with the value as the page URL spells it.
    if (parsed.kind === 'siteModel') {
      return [
        feeds.getFeedEntry('site-model', { values: { model: parsed.model }, rawValues }),
        feeds.getFeedEntry('recent'),
      ]
    }

    if (parsed.kind === 'focalLength') {
      return [
        feeds.getFeedEntry('focal-length', {
          values: { focalLength: parsed.focalLength },
          rawValues,
        }),
        feeds.getFeedEntry('recent'),
      ]
    }

    if (parsed.kind === 'color') {
      return [
        feeds.getFeedEntry('color', { values: { color: parsed.color }, rawValues }),
        feeds.getFeedEntry('recent'),
      ]
    }

    const { username } = parsed

    if (parsed.kind === 'model') {
      return [
        feeds.getFeedEntry('model', { values: { username, model: parsed.model }, rawValues }),
        feeds.getFeedEntry('recent'),
      ]
    }

    if (parsed.kind === 'folder') {
      return [
        feeds.getFeedEntry('folder', { values: { username, folder: parsed.folder }, rawValues }),
        feeds.getFeedEntry('recent'),
      ]
    }

    if (parsed.kind === 'tag') {
      return [
        feeds.getFeedEntry('tag', { values: { username, tag: parsed.tag }, rawValues }),
        feeds.getFeedEntry('recent'),
      ]
    }

    if (parsed.kind === 'favorite') {
      return [
        feeds.getFeedEntry('stars', { values: { username }, rawValues }),
        feeds.getFeedEntry('recent'),
      ]
    }

    if (parsed.kind === 'starfriends') {
      return [
        feeds.getFeedEntry('star-friends', { values: { username }, rawValues }),
        feeds.getFeedEntry('recent'),
      ]
    }

    return [
      feeds.getFeedEntry('photos', { values: { username }, rawValues }),
      feeds.getFeedEntry('recent'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
