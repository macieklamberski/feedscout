import { getPathSegments, isAnyOf, isHostOf } from 'trousse'
import { flipboard } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

export type FlipboardUrl =
  | { kind: 'profile'; username: string }
  | { kind: 'magazine'; username: string; magazine: string }
  | { kind: 'topic'; topic: string }

export const hosts = flipboard.hosts.exact

// Flipboard redirects these profile tabs to the profile itself.
const profileSubpaths = ['followers', 'following', 'magazines']

const feeds = withHintLabels(flipboard.feeds)

export const parseFlipboardUrl = (url: string): FlipboardUrl | undefined => {
  if (!isHostOf(url, hosts)) {
    return
  }

  const [routeOrHandle, topicOrMagazine, article] = getPathSegments(url)

  // A third segment is an article flipped into a magazine, which has no feed.
  if (!routeOrHandle || article) {
    return
  }

  if (isAnyOf(routeOrHandle, 'topic')) {
    if (!topicOrMagazine) {
      return
    }

    return { kind: 'topic', topic: topicOrMagazine }
  }

  // Only a leading @ marks a user, so site routes like /explore never read as one.
  if (!routeOrHandle.startsWith('@') || routeOrHandle.length === 1) {
    return
  }

  const username = routeOrHandle.slice(1)

  if (!topicOrMagazine || isAnyOf(topicOrMagazine, profileSubpaths)) {
    return { kind: 'profile', username }
  }

  // Storyboards share the magazine URL shape and its .rss feed.
  return { kind: 'magazine', username, magazine: topicOrMagazine }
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

    if (parsed.kind === 'profile') {
      return [feeds.getFeedEntry('profile', { values: { username: parsed.username } })]
    }

    if (parsed.kind === 'magazine') {
      const { username, magazine } = parsed

      return [feeds.getFeedEntry('magazine', { values: { username, magazine } })]
    }

    return [feeds.getFeedEntry('topic', { values: { topic: parsed.topic } })]
  },

  getFeedHint: feeds.getFeedHint,
}
