import { execOn } from 'trousse'
import { mybb } from 'urlatlas'
import type { ResolveUrlFn } from '../../common/types.js'
import {
  type PlatformSite,
  readPlatformSite,
  withHintLabels,
} from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import {
  createReadLink,
  findElement,
  getCookieNames,
  hasClass,
  hasMarker,
  readLinkAttribute,
} from '../../common/utils.js'

// Discoverability: Discoverable without handler.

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
  url: string,
  content: string | undefined,
  resolveUrlFn?: ResolveUrlFn,
): string | undefined => {
  const navigation = findElement(content, (element) => {
    return element.name === 'div' && hasClass(element, 'navigation')
  })
  const readLink = createReadLink(url, resolveUrlFn)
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
  resolveUrlFn?: ResolveUrlFn,
): MybbPage | undefined => {
  const page = mybb.pages.readUrl(url, { isAnyHost: true })

  if (!page) {
    return
  }

  const rootPath = execOn(rootPathRegex, content)?.[1]
  const root = createReadLink(url, resolveUrlFn)(rootPath)
  const { scheme, host, base = [] } = page.values
  const rootSite = root === undefined ? undefined : readPlatformSite(mybb.pages, root)
  const site = rootSite ?? { scheme, host, base }

  if (page.key === 'forum') {
    return { site, forumId: page.values.forumId }
  }

  if (page.key === 'thread') {
    return { site, forumId: getBreadcrumbForumId(url, content, resolveUrlFn) }
  }

  return { site }
}

export const mybbHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    return hasMarker(content, headers, { html: isMybbHtml, headers: isMybbHeaders }, url)
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
    const page = getMybbPage(url, content, resolveUrlFn)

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
