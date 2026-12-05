import { devto } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: community.
// Handler needed for: latest, posts, tag.

export type DevtoUrl =
  | { kind: 'profile'; owner: string }
  | { kind: 'tag'; tag: string }
  | { kind: 'latest' }
  | { kind: 'home' }

const feeds = withHintLabels(devto.feeds)

// An article lives under its author's name, a user or an organization: /{name}/{slug}.
export const parseDevtoUrl = (url: string): DevtoUrl | undefined => {
  const page = devto.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'tag') {
    return { kind: 'tag', tag: page.values.tag }
  }

  if (page.key === 'profile') {
    return { kind: 'profile', owner: page.values.owner }
  }

  return { kind: page.key }
}

export const devtoHandler: PlatformHandler = {
  match: (url) => {
    return parseDevtoUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseDevtoUrl(url)

    if (!parsed) {
      return []
    }

    // The community and latest feeds need no value from the page, so every page builds them after
    // its own feeds.
    if (parsed.kind === 'home') {
      return [feeds.getFeedEntry('community'), feeds.getFeedEntry('latest')]
    }

    if (parsed.kind === 'latest') {
      return [feeds.getFeedEntry('latest'), feeds.getFeedEntry('community')]
    }

    const rawValues = devto.pages.readUrl(url)?.rawValues

    if (parsed.kind === 'tag') {
      return [
        feeds.getFeedEntry('tag', {
          values: { tag: parsed.tag },
          rawValues,
        }),
        feeds.getFeedEntry('community'),
        feeds.getFeedEntry('latest'),
      ]
    }

    return [
      feeds.getFeedEntry('posts', { values: { owner: parsed.owner }, rawValues }),
      feeds.getFeedEntry('community'),
      feeds.getFeedEntry('latest'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
