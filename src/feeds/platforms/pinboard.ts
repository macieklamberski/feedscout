import { decodePercent, getPathSegments, isHostOf, parseUrl } from 'trousse'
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

const hosts = pinboard.hosts.exact

const userRegex = /^u:(.+)$/i
const tagRegex = /^t:(.+)$/i
const sourceRegex = /^from:(.+)$/i
const recentRegex = /^\/recent\/?$/i

const feeds = withHintLabels(pinboard.feeds)

// urlatlas reads the tag segments case-sensitively, so `T:rust` is parsed here and written back
// with the `t:` prefix the feed rows take.
const toTagSegments = (tags: Array<string>): Array<string> => {
  return tags.map((tag) => `t:${tag}`)
}

export const parsePinboardUrl = (url: string): PinboardUrl | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl || !isHostOf(parsedUrl, hosts)) {
    return
  }

  const [first, ...rest] = getPathSegments(parsedUrl)
  const rawUsername = first?.match(userRegex)?.[1]

  // User bookmarks, narrowed by one or more tags: /u:{user}/t:{tag}/t:{tag}/.
  if (rawUsername) {
    const username = decodePercent(rawUsername)
    const tags: Array<string> = []
    let source: string | undefined

    for (const segment of rest) {
      const tag = tagRegex.exec(segment)?.[1]

      if (tag) {
        tags.push(decodePercent(tag))
      }

      const segmentSource = sourceRegex.exec(segment)?.[1]

      if (segmentSource) {
        source = decodePercent(segmentSource)
      }
    }

    if (source) {
      return { kind: 'userSource', username, tags, source }
    }

    if (tags.length > 0) {
      return { kind: 'userTag', username, tags }
    }

    return { kind: 'user', username }
  }

  // Site-wide tag page: /t:{tag}/, where every segment is a tag.
  const siteTags = [first, ...rest].map((segment) => segment?.match(tagRegex)?.[1])

  if (siteTags.length > 0 && siteTags.every(Boolean)) {
    return { kind: 'tag', tags: siteTags.filter((tag) => tag !== undefined).map(decodePercent) }
  }

  if (recentRegex.test(parsedUrl.pathname)) {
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
            tags: toTagSegments(parsed.tags),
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
            tags: toTagSegments(parsed.tags),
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
        feeds.getFeedEntry('tag', { values: { tags: toTagSegments(parsed.tags) }, rawValues }),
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
