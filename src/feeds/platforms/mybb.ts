import { parseUrl } from 'trousse'
import { mybb } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, getCookieNames, hasClass, hasMarker } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type MybbPage = { root?: string; base?: Array<string>; forumId?: string }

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
const getBreadcrumbForumId = (url: string, content: string | undefined): string | undefined => {
  const navigation = findElement(content, (element) => {
    return element.name === 'div' && hasClass(element, 'navigation')
  })
  let forumId: string | undefined

  for (const child of navigation?.children ?? []) {
    if (!('attribs' in child) || child.name !== 'a') {
      continue
    }

    const link = mybb.pages.readUrl(parseUrl(child.attribs.href ?? '', url)?.href ?? '', {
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
const getMybbPage = (url: string, content: string | undefined): MybbPage | undefined => {
  const page = mybb.pages.readUrl(url, { isAnyHost: true })

  if (!page) {
    return
  }

  const root = content?.match(rootPathRegex)?.[1]
  const { base } = page.values

  if (page.key === 'forum') {
    return { root, base, forumId: page.values.forumId }
  }

  if (page.key === 'thread') {
    return { root, base, forumId: getBreadcrumbForumId(url, content) }
  }

  return { root, base }
}

export const mybbHandler: PlatformHandler = {
  match: (url, content, headers) => {
    return hasMarker(content, headers, { html: isMybbHtml, headers: isMybbHeaders }, url)
  },

  resolve: (url, content) => {
    const page = getMybbPage(url, content)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const { root } = page
    const base = root ? undefined : page.base
    const rawValues = mybb.pages.readUrl(url, { isAnyHost: true })?.rawValues

    if (page.forumId) {
      return [
        pageFeeds.getFeedEntry('forum', {
          values: { root, base, forumId: page.forumId },
          rawValues,
          format: 'rss',
        }),
        pageFeeds.getFeedEntry('forum', {
          values: { root, base, forumId: page.forumId },
          rawValues,
          format: 'atom',
        }),
        pageFeeds.getFeedEntry('threads', { values: { root, base }, rawValues, format: 'rss' }),
        pageFeeds.getFeedEntry('threads', { values: { root, base }, rawValues, format: 'atom' }),
      ]
    }

    return [
      pageFeeds.getFeedEntry('threads', { values: { root, base }, rawValues, format: 'rss' }),
      pageFeeds.getFeedEntry('threads', { values: { root, base }, rawValues, format: 'atom' }),
    ]
  },
}
