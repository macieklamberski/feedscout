import { getQueryParam, parseUrl } from 'trousse'
import { phpbb } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import {
  digitsRegex,
  findElement,
  getCookieNames,
  getScriptDirectory,
  hasElementWithId,
  hasMarker,
} from '../../common/utils.js'
import { isForumotionHtml } from './forumotion.js'

// Discoverability: Discoverable without handler.

export type PhpbbPage = { boardUrl: string; forumId?: string; topicId?: string }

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

const getNumericParam = (
  searchParams: URLSearchParams | undefined,
  name: string,
): string | undefined => {
  const value = getQueryParam(searchParams, name)

  if (value && digitsRegex.test(value)) {
    return value
  }
}

const getPhpbbPage = (url: string, content: string | undefined): PhpbbPage | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  const { origin, pathname, searchParams } = parsedUrl
  // A post link, `viewtopic.php?p={id}`, names no topic, and the page's canonical link does.
  const canonicalLink = findElement(content, (element) => {
    return element.name === 'link' && element.attribs.rel === 'canonical'
  })
  const canonicalUrl = parseUrl(canonicalLink?.attribs.href, url)

  return {
    // A board is routinely mounted under a sub-path such as `/community`.
    boardUrl: `${origin}${getScriptDirectory(pathname)}`,
    forumId: getNumericParam(searchParams, 'f'),
    topicId: getNumericParam(searchParams, 't') ?? getNumericParam(canonicalUrl?.searchParams, 't'),
  }
}

export const phpbbHandler: PlatformHandler = {
  match: (_url, content, headers) => {
    return hasMarker(content, headers, { html: isPhpbbHtml, headers: isPhpbbHeaders })
  },

  resolve: (url, content) => {
    const page = getPhpbbPage(url, content)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const { boardUrl: root, forumId, topicId } = page

    if (topicId && forumId) {
      return [
        pageFeeds.getFeedEntry('topic', { values: { root, topicId } }),
        pageFeeds.getFeedEntry('forum', { values: { root, forumId } }),
        pageFeeds.getFeedEntry('site', { values: { root } }),
        pageFeeds.getFeedEntry('news', { values: { root } }),
        pageFeeds.getFeedEntry('new-topics', { values: { root } }),
        pageFeeds.getFeedEntry('active-topics', { values: { root } }),
        pageFeeds.getFeedEntry('forums', { values: { root } }),
      ]
    }

    if (topicId) {
      return [
        pageFeeds.getFeedEntry('topic', { values: { root, topicId } }),
        pageFeeds.getFeedEntry('site', { values: { root } }),
        pageFeeds.getFeedEntry('news', { values: { root } }),
        pageFeeds.getFeedEntry('new-topics', { values: { root } }),
        pageFeeds.getFeedEntry('active-topics', { values: { root } }),
        pageFeeds.getFeedEntry('forums', { values: { root } }),
      ]
    }

    if (forumId) {
      return [
        pageFeeds.getFeedEntry('forum', { values: { root, forumId } }),
        pageFeeds.getFeedEntry('site', { values: { root } }),
        pageFeeds.getFeedEntry('news', { values: { root } }),
        pageFeeds.getFeedEntry('new-topics', { values: { root } }),
        pageFeeds.getFeedEntry('active-topics', { values: { root } }),
        pageFeeds.getFeedEntry('forums', { values: { root } }),
      ]
    }

    return [
      pageFeeds.getFeedEntry('site', { values: { root } }),
      pageFeeds.getFeedEntry('news', { values: { root } }),
      pageFeeds.getFeedEntry('new-topics', { values: { root } }),
      pageFeeds.getFeedEntry('active-topics', { values: { root } }),
      pageFeeds.getFeedEntry('forums', { values: { root } }),
    ]
  },
}
