import { flipboard } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

export type FlipboardUrl =
  | { kind: 'profile'; username: string }
  | { kind: 'magazine'; username: string; magazine: string }
  | { kind: 'topic'; topic: string }

export const hosts = flipboard.hosts.exact

const feeds = withHintLabels(flipboard.feeds)

export const parseFlipboardUrl = (url: string): FlipboardUrl | undefined => {
  const page = flipboard.pages.readUrl(url)

  if (page?.key === 'profile') {
    return { kind: 'profile', username: page.values.username }
  }

  // Storyboards share the magazine URL shape and its .rss feed.
  if (page?.key === 'magazine') {
    return { kind: 'magazine', username: page.values.username, magazine: page.values.magazine }
  }

  if (page?.key === 'topic') {
    return { kind: 'topic', topic: page.values.topic }
  }
}

export const flipboardHandler: PlatformHandler = {
  match: (url) => {
    return parseFlipboardUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseFlipboardUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = flipboard.pages.readUrl(url)?.rawValues

    if (parsed.kind === 'profile') {
      return [feeds.getFeedEntry('profile', { values: { username: parsed.username }, rawValues })]
    }

    if (parsed.kind === 'magazine') {
      const { username, magazine } = parsed

      return [feeds.getFeedEntry('magazine', { values: { username, magazine }, rawValues })]
    }

    return [feeds.getFeedEntry('topic', { values: { topic: parsed.topic }, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
