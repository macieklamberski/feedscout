import { pinboard } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: bookmarks, popular, recent, user-tag.

export type PinboardUrl =
  | { kind: 'userTag'; username: string; tags: Array<string> }
  | { kind: 'userSource'; username: string; tags: Array<string>; source: string }
  | { kind: 'user'; username: string }
  | { kind: 'tag'; tags: Array<string> }
  | { kind: 'recent' }
  | { kind: 'popular' }

const feeds = withHintLabels(pinboard.feeds)

// A tag is read as its `t:{tag}` segment, which the feed rows take as written.
export const parsePinboardUrl = (url: string): PinboardUrl | undefined => {
  const page = pinboard.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'source') {
    const { username, tags = [], source } = page.values

    return { kind: 'userSource', username, tags, source }
  }

  if (page.key === 'user-tag') {
    return { kind: 'userTag', username: page.values.username, tags: page.values.tags }
  }

  if (page.key === 'user') {
    return { kind: 'user', username: page.values.username }
  }

  if (page.key === 'tag') {
    return { kind: 'tag', tags: page.values.tags }
  }

  if (page.key === 'recent') {
    return { kind: 'recent' }
  }

  return { kind: 'popular' }
}

export const pinboardHandler: PlatformHandler = {
  match: (url) => {
    return parsePinboardUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parsePinboardUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = pinboard.pages.readUrl(url)?.rawValues

    // The recent and popular lists need no value from the page, so every page builds them after its
    // own feeds.
    if (parsed.kind === 'userTag') {
      return [
        feeds.getFeedEntry('user-tag', {
          values: {
            username: parsed.username,
            tags: parsed.tags,
          },
          rawValues,
        }),
        feeds.getFeedEntry('recent'),
        feeds.getFeedEntry('popular'),
      ]
    }

    if (parsed.kind === 'userSource') {
      return [
        feeds.getFeedEntry('source', {
          values: {
            username: parsed.username,
            tags: parsed.tags,
            source: parsed.source,
          },
          rawValues,
        }),
        feeds.getFeedEntry('recent'),
        feeds.getFeedEntry('popular'),
      ]
    }

    if (parsed.kind === 'user') {
      return [
        feeds.getFeedEntry('bookmarks', { values: { username: parsed.username }, rawValues }),
        feeds.getFeedEntry('recent'),
        feeds.getFeedEntry('popular'),
      ]
    }

    // It answered 500 on 2026-09-26 while Pinboard's search backend was down, and validation
    // drops it until the backend is back.
    if (parsed.kind === 'tag') {
      return [
        feeds.getFeedEntry('tag', { values: { tags: parsed.tags }, rawValues }),
        feeds.getFeedEntry('recent'),
        feeds.getFeedEntry('popular'),
      ]
    }

    if (parsed.kind === 'recent') {
      return [feeds.getFeedEntry('recent'), feeds.getFeedEntry('popular')]
    }

    return [feeds.getFeedEntry('popular'), feeds.getFeedEntry('recent')]
  },

  getFeedHint: feeds.getFeedHint,
}
