import { getPathSegments } from 'trousse'
import { lobsters } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, getCookieNames, hasMarker } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: domain, stories, tag, top.
// Handler needed for: comments, newest, user-stories.

// On another site a category, top or comments page can link a feed that is not built here, so
// every page outside this list, except the front page, is left to the other methods.
const otherSiteKeys = ['tag', 'domain', 'user', 'newest']

const tableFeeds = withHintLabels(lobsters.feeds)

export const isLobstersHtml = (content: string): boolean => {
  const story = findElement(content, ({ name, attribs }) => {
    return name === 'li' && attribs.id === `story_${attribs['data-shortid']}`
  })

  return story !== undefined
}

export const isLobstersHeaders = (headers: Headers): boolean => {
  return getCookieNames(headers).includes('lobster_trap')
}

export const lobstersHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (lobsters.pages.readUrl(url)) {
      return true
    }

    if (!hasMarker(content, headers, { html: isLobstersHtml, headers: isLobstersHeaders })) {
      return false
    }

    const page = lobsters.pages.readUrl(url, { isAnyHost: true })

    return page !== undefined && (otherSiteKeys.includes(page.key) || !getPathSegments(url).length)
  },

  resolve: (url) => {
    const page = lobsters.pages.readUrl(url, { isAnyHost: true })
    const feeds = tableFeeds.forSite(url)

    if (!page || !feeds) {
      return []
    }

    const { rawValues } = page

    // The site-wide stories, newest and comments feeds need no value from the page, so every page
    // builds them after its own feeds.
    // A comma joins several tags: /t/{tag1},{tag2}.
    if (page.key === 'tag') {
      return [
        feeds.getFeedEntry('tag', { values: page.values, rawValues }),
        feeds.getFeedEntry('stories'),
        feeds.getFeedEntry('newest'),
        feeds.getFeedEntry('comments'),
      ]
    }

    if (page.key === 'domain') {
      return [
        feeds.getFeedEntry('domain', { values: page.values, rawValues }),
        feeds.getFeedEntry('stories'),
        feeds.getFeedEntry('newest'),
        feeds.getFeedEntry('comments'),
      ]
    }

    if (page.key === 'user') {
      return [
        feeds.getFeedEntry('user-stories', { values: page.values, rawValues }),
        feeds.getFeedEntry('stories'),
        feeds.getFeedEntry('newest'),
        feeds.getFeedEntry('comments'),
      ]
    }

    // The top page without a period redirects to the one-week page.
    if (page.key === 'top') {
      const variant = page.values.period ? undefined : 'default-period'

      return [
        feeds.getFeedEntry('top', { values: page.values, rawValues, variant }),
        feeds.getFeedEntry('stories'),
        feeds.getFeedEntry('newest'),
        feeds.getFeedEntry('comments'),
      ]
    }

    if (page.key === 'newest') {
      return [
        feeds.getFeedEntry('newest'),
        feeds.getFeedEntry('stories'),
        feeds.getFeedEntry('comments'),
      ]
    }

    if (page.key === 'comments') {
      return [
        feeds.getFeedEntry('comments'),
        feeds.getFeedEntry('stories'),
        feeds.getFeedEntry('newest'),
      ]
    }

    return [
      feeds.getFeedEntry('stories'),
      feeds.getFeedEntry('newest'),
      feeds.getFeedEntry('comments'),
    ]
  },

  getFeedHint: tableFeeds.getFeedHint,
}
