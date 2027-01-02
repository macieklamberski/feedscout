import { getAnyOf, parseResolvedUrl } from 'trousse'
import { discourse } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { hasMarker } from '../../common/utils/markers.js'
import {
  findElement,
  hasElementWithId,
  hasMetaContent,
  readLinkAttribute,
} from '../../common/utils/pages.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: category, top, topic.
// Handler needed for: activity, latest, posts.

const feeds = withHintLabels(discourse.feeds)

export const isDiscourseHtml = (content: string): boolean => {
  return (
    hasMetaContent(content, 'generator', 'Discourse') ||
    hasElementWithId(content, 'data-discourse-setup')
  )
}

export const isDiscourseHeaders = (headers: Headers): boolean => {
  return headers.has('x-discourse-route')
}

// An install under a sub-path such as `/forum` names it in the setup meta's `data-base-uri`.
const getBasePath = (content: string | undefined, readLink: ReadLinkFn): string => {
  const setup = findElement(content, (element) => element.attribs.id === 'data-discourse-setup')
  const baseUrl = readLinkAttribute(setup, 'data-base-uri', readLink)

  return parseResolvedUrl(baseUrl)?.pathname ?? ''
}

export const discourseHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    if (!hasMarker(content, headers, { html: isDiscourseHtml, headers: isDiscourseHeaders })) {
      return false
    }

    return discourse.pages.readUrl(url, { isAnyHost: true }) !== undefined
  },

  resolve: (url, { content, ...context } = {}) => {
    // A path the table does not name falls back to the latest topics, on the root and elsewhere.
    const base = getBasePath(content, getReadLink(url, context))
    const page = discourse.pages.readUrl(url, { isAnyHost: true, base })
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const { values, rawValues } = page

    // The latest topics and posts need no value from the page, so every page builds them after its
    // own feeds.
    if (page.key === 'topic') {
      return [
        pageFeeds.getFeedEntry('topic', { values, rawValues }),
        pageFeeds.getFeedEntry('latest', { values }),
        pageFeeds.getFeedEntry('posts', { values }),
      ]
    }

    if (page.key === 'user') {
      return [
        pageFeeds.getFeedEntry('activity', { values, rawValues }),
        pageFeeds.getFeedEntry('latest', { values }),
        pageFeeds.getFeedEntry('posts', { values }),
      ]
    }

    if (page.key === 'category') {
      return [
        pageFeeds.getFeedEntry('category', { values, rawValues }),
        pageFeeds.getFeedEntry('latest', { values }),
        pageFeeds.getFeedEntry('posts', { values }),
      ]
    }

    if (page.key === 'tag') {
      return [
        pageFeeds.getFeedEntry('tag', { values, rawValues }),
        pageFeeds.getFeedEntry('latest', { values }),
        pageFeeds.getFeedEntry('posts', { values }),
      ]
    }

    // The table checks only the shape of a period, so one Discourse does not serve is dropped.
    if (page.key === 'top') {
      const period = getAnyOf(page.values.period, discourse.values.period)

      return [
        pageFeeds.getFeedEntry('top', { values: { ...values, period } }),
        pageFeeds.getFeedEntry('latest', { values }),
        pageFeeds.getFeedEntry('posts', { values }),
      ]
    }

    return [
      pageFeeds.getFeedEntry('latest', { values }),
      pageFeeds.getFeedEntry('posts', { values }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
