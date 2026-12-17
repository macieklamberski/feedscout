import { anyWordMatchesAnyOf } from 'trousse'
import { phpbb } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import {
  findElement,
  getCookieNames,
  getReadLink,
  hasElementWithId,
  hasMarker,
  type ReadLinkFn,
  readLinkAttribute,
} from '../../common/utils.js'
import { isForumotionHtml } from './forumotion.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: active-topics, forum, forums, news, site, topic.
// Handler needed for: new-topics.

export type PhpbbPage = {
  scheme: string
  host: string
  base?: Array<string>
  forumId?: string
  topicId?: string
}

const feeds = withHintLabels(phpbb.feeds)

// Forumotion's phpBB3 template prints the same body id and serves none of phpBB's feeds.
export const isPhpbbHtml = (content: string): boolean => {
  return hasElementWithId(content, 'phpbb') && !isForumotionHtml(content)
}

// phpBB sets `{name}_u`, `{name}_k` and `{name}_sid`, where the board picks the name.
export const isPhpbbHeaders = (headers: Headers): boolean => {
  const names = getCookieNames(headers)

  return names.some((name) => {
    if (!name.endsWith('_sid')) {
      return false
    }

    const prefix = name.slice(0, -'_sid'.length)

    return names.includes(`${prefix}_u`) && names.includes(`${prefix}_k`)
  })
}

const readTopicId = (url: string | undefined): string | undefined => {
  const page = phpbb.pages.readUrl(url ?? '', { isAnyHost: true })

  if (page?.key !== 'topic') {
    return
  }

  return page.values.topicId
}

const getPhpbbPage = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn,
): PhpbbPage | undefined => {
  const page = phpbb.pages.readUrl(url, { isAnyHost: true })

  if (!page) {
    return
  }

  // A post link, `viewtopic.php?p={id}`, names no topic, and the page's canonical link does.
  const canonicalLink = findElement(content, (element) => {
    return element.name === 'link' && anyWordMatchesAnyOf(element.attribs.rel ?? '', ['canonical'])
  })
  const canonicalUrl = readLinkAttribute(canonicalLink, 'href', readLink)

  return {
    // A board is routinely mounted under a sub-path such as `/community`.
    scheme: page.values.scheme,
    host: page.values.host,
    base: page.values.base,
    forumId: page.key === 'board' ? undefined : page.values.forumId,
    topicId: readTopicId(url) ?? readTopicId(canonicalUrl),
  }
}

export const phpbbHandler: PlatformHandler = {
  match: (_url, { content, headers } = {}) => {
    return hasMarker(content, headers, { html: isPhpbbHtml, headers: isPhpbbHeaders })
  },

  resolve: (url, context = {}) => {
    const { content } = context

    const page = getPhpbbPage(url, content, getReadLink(url, context))
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const { forumId, topicId, ...site } = page

    if (topicId && forumId) {
      return [
        pageFeeds.getFeedEntry('topic', { values: { ...site, topicId } }),
        pageFeeds.getFeedEntry('forum', { values: { ...site, forumId } }),
        pageFeeds.getFeedEntry('site', { values: site }),
        pageFeeds.getFeedEntry('news', { values: site }),
        pageFeeds.getFeedEntry('new-topics', { values: site }),
        pageFeeds.getFeedEntry('active-topics', { values: site }),
        pageFeeds.getFeedEntry('forums', { values: site }),
      ]
    }

    if (topicId) {
      return [
        pageFeeds.getFeedEntry('topic', { values: { ...site, topicId } }),
        pageFeeds.getFeedEntry('site', { values: site }),
        pageFeeds.getFeedEntry('news', { values: site }),
        pageFeeds.getFeedEntry('new-topics', { values: site }),
        pageFeeds.getFeedEntry('active-topics', { values: site }),
        pageFeeds.getFeedEntry('forums', { values: site }),
      ]
    }

    if (forumId) {
      return [
        pageFeeds.getFeedEntry('forum', { values: { ...site, forumId } }),
        pageFeeds.getFeedEntry('site', { values: site }),
        pageFeeds.getFeedEntry('news', { values: site }),
        pageFeeds.getFeedEntry('new-topics', { values: site }),
        pageFeeds.getFeedEntry('active-topics', { values: site }),
        pageFeeds.getFeedEntry('forums', { values: site }),
      ]
    }

    return [
      pageFeeds.getFeedEntry('site', { values: site }),
      pageFeeds.getFeedEntry('news', { values: site }),
      pageFeeds.getFeedEntry('new-topics', { values: site }),
      pageFeeds.getFeedEntry('active-topics', { values: site }),
      pageFeeds.getFeedEntry('forums', { values: site }),
    ]
  },
}
