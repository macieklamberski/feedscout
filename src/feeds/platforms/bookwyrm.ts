import { decodePercent, getAnyOf, getPathSegments, isAnyOf } from 'trousse'
import { bookwyrm } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { hasMarker, hasMetaContent } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: activity, shelf.
// Handler needed for: comments, quotes, reviews.

export type BookwyrmUrl =
  | { kind: 'profile'; username: string }
  | { kind: 'shelf'; username: string; section: string; shelf: string }
  | { kind: 'subpage'; username: string }

// The trailing boundary keeps sibling repositories such as `bookwyrm-docs` out.
const sourceLinkRegex = /github\.com\/bookwyrm-social\/bookwyrm(?![\w-])/i

const shelfSections = ['shelf', 'books']

const feeds = withHintLabels(bookwyrm.feeds)

export const isBookwyrmHtml = (content: string): boolean => {
  return sourceLinkRegex.test(content) || hasMetaContent(content, 'generator', 'BookWyrm')
}

export const parseBookwyrmUrl = (url: string): BookwyrmUrl | undefined => {
  const [prefix, rawUsername, section, shelf] = getPathSegments(url)

  if (!isAnyOf(prefix, 'user') || !rawUsername) {
    return
  }

  const username = decodePercent(rawUsername)

  if (!section) {
    return { kind: 'profile', username }
  }

  const shelfSection = getAnyOf(section, shelfSections)

  if (shelfSection && shelf) {
    return { kind: 'shelf', username, section: shelfSection, shelf: decodePercent(shelf) }
  }

  return { kind: 'subpage', username }
}

export const bookwyrmHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (!hasMarker(content, headers, { html: isBookwyrmHtml }, url)) {
      return false
    }

    return parseBookwyrmUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseBookwyrmUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    const { username } = parsed
    const rawValues = bookwyrm.pages.readUrl(url, { isAnyHost: true })?.rawValues

    // Shelf page: /user/{username}/(shelf|books)/{shelf-id}, so the shelf feed goes first.
    if (parsed.kind === 'shelf') {
      return [
        page.getFeedEntry('shelf', {
          values: {
            username,
            section: parsed.section,
            shelf: parsed.shelf,
          },
          rawValues,
        }),
        page.getFeedEntry('activity', { values: { username }, rawValues }),
        page.getFeedEntry('reviews', { values: { username }, rawValues }),
        page.getFeedEntry('quotes', { values: { username }, rawValues }),
        page.getFeedEntry('comments', { values: { username }, rawValues }),
      ]
    }

    return [
      page.getFeedEntry('activity', { values: { username }, rawValues }),
      page.getFeedEntry('reviews', { values: { username }, rawValues }),
      page.getFeedEntry('quotes', { values: { username }, rawValues }),
      page.getFeedEntry('comments', { values: { username }, rawValues }),
    ]
  },
}
