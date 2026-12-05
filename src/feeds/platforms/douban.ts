import { isHostOf, parseUrl } from 'trousse'
import { douban } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { digitsRegex } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: interests, subject-reviews.
// Handler needed for: book-reviews, drama-reviews, movie-reviews, music-reviews, new-movie-reviews, notes, popular-reviews, reviews.

export type DoubanUrl =
  | { kind: 'user'; username: string }
  | { kind: 'subject'; subjectId: string }
  | { kind: 'home' }

// The sections that serve profile and subject pages. Other subdomains are service hosts, such
// as accounts and api.
const hosts = douban.hosts.exact

const subjectRegex = /^\/subject\/(?<subjectId>[^/]+)/i

const feeds = withHintLabels(douban.feeds)

export const parseDoubanUrl = (url: string): DoubanUrl | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  if (!isHostOf(parsedUrl, hosts)) {
    return
  }

  const { pathname } = parsedUrl
  const userPage = douban.pages.readUrl(url)

  if (userPage?.key === 'user') {
    return { kind: 'user', username: userPage.values.username }
  }

  // Subject page: /subject/{id}/
  const subjectId = pathname.match(subjectRegex)?.groups?.subjectId

  if (subjectId && digitsRegex.test(subjectId)) {
    return { kind: 'subject', subjectId }
  }

  if (pathname === '/') {
    return { kind: 'home' }
  }
}

export const doubanHandler: PlatformHandler = {
  match: (url) => {
    return parseDoubanUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseDoubanUrl(url)

    if (!parsed) {
      return []
    }

    // The category review feeds need no value from the page, so every page builds them after its
    // own feeds.
    if (parsed.kind === 'user') {
      const values = { username: parsed.username }
      const rawValues = douban.pages.readUrl(url)?.rawValues

      return [
        feeds.getFeedEntry('interests', { values, rawValues }),
        feeds.getFeedEntry('reviews', { values, rawValues }),
        feeds.getFeedEntry('notes', { values, rawValues }),
        feeds.getFeedEntry('book-reviews'),
        feeds.getFeedEntry('movie-reviews'),
        feeds.getFeedEntry('music-reviews'),
        feeds.getFeedEntry('drama-reviews'),
        feeds.getFeedEntry('new-movie-reviews'),
        feeds.getFeedEntry('popular-reviews'),
      ]
    }

    if (parsed.kind === 'subject') {
      return [
        feeds.getFeedEntry('subject-reviews', { values: { subjectId: parsed.subjectId } }),
        feeds.getFeedEntry('book-reviews'),
        feeds.getFeedEntry('movie-reviews'),
        feeds.getFeedEntry('music-reviews'),
        feeds.getFeedEntry('drama-reviews'),
        feeds.getFeedEntry('new-movie-reviews'),
        feeds.getFeedEntry('popular-reviews'),
      ]
    }

    return [
      feeds.getFeedEntry('book-reviews'),
      feeds.getFeedEntry('movie-reviews'),
      feeds.getFeedEntry('music-reviews'),
      feeds.getFeedEntry('drama-reviews'),
      feeds.getFeedEntry('new-movie-reviews'),
      feeds.getFeedEntry('popular-reviews'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
