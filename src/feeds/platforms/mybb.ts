import { execOn } from 'trousse'
import { mybb } from 'urlatlas'
import {
  type PlatformSite,
  readPlatformSite,
  withHintLabels,
} from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { getCookieNames, hasMarker } from '../../common/utils/markers.js'
import { findElement, hasClass, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: threads.
// Handler needed for: forum.

export type MybbPage = { site: PlatformSite; forumId?: string }

const rootPathRegex = /var rootpath = "([^"]+)"/

const feeds = withHintLabels(mybb.feeds)

// MyBB prepends the board's cookie prefix setting to the name.
export const isMybbHeaders = (headers: Headers): boolean => {
  return getCookieNames(headers).some((name) => name.endsWith('mybb[lastvisit]'))
}

// Core `headerinclude` prints these for `general.js` whatever the theme. A board can stop
// sending the cookies to guests, as community.mybb.com does.
export const isMybbHtml = (content: string): boolean => {
  return content.includes('var cookiePrefix =') && content.includes('var cookieDomain =')
}

// The core breadcrumb ends with the thread's forum, and its page list sits in a nested div.
const getBreadcrumbForumId = (
  content: string | undefined,
  readLink: ReadLinkFn,
): string | undefined => {
  const navigation = findElement(content, (element) => {
    return element.name === 'div' && hasClass(element, 'navigation')
  })
  let forumId: string | undefined

  for (const child of navigation?.children ?? []) {
    if (!('attribs' in child) || child.name !== 'a') {
      continue
    }

    const link = mybb.pages.readUrl(readLinkAttribute(child, 'href', readLink) ?? '', {
      isAnyHost: true,
    })

    if (link?.key === 'forum') {
      forumId = link.values.forumId
    }
  }

  return forumId
}

// MyBB 1.8 prints the board URL as `rootpath`. Every MyBB script sits in the install
// root, so on an older board the page's directory is the root.
const getMybbPage = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn,
): MybbPage | undefined => {
  const page = mybb.pages.readUrl(url, { isAnyHost: true })

  if (!page) {
    return
  }

  const rootPath = execOn(rootPathRegex, content)?.[1]
  const root = readLink(rootPath)
  const { scheme, host, base = [] } = page.values
  const rootSite = root === undefined ? undefined : readPlatformSite(mybb.pages, root)
  const site = rootSite ?? { scheme, host, base }

  if (page.key === 'forum') {
    return { site, forumId: page.values.forumId }
  }

  if (page.key === 'thread') {
    return { site, forumId: getBreadcrumbForumId(content, readLink) }
  }

  return { site }
}

export const mybbHandler: PlatformHandler = {
  match: (_url, { content, headers } = {}) => {
    return hasMarker(content, headers, { html: isMybbHtml, headers: isMybbHeaders })
  },

  resolve: (url, context = {}) => {
    const { content } = context

    const page = getMybbPage(url, content, getReadLink(url, context))

    if (!page) {
      return []
    }

    const { site, forumId } = page

    if (forumId) {
      return [
        feeds.getFeedEntry('forum', { values: { ...site, forumId }, format: 'rss' }),
        feeds.getFeedEntry('forum', { values: { ...site, forumId }, format: 'atom' }),
        feeds.getFeedEntry('threads', { values: site, format: 'rss' }),
        feeds.getFeedEntry('threads', { values: site, format: 'atom' }),
      ]
    }

    return [
      feeds.getFeedEntry('threads', { values: site, format: 'rss' }),
      feeds.getFeedEntry('threads', { values: site, format: 'atom' }),
    ]
  },
}
