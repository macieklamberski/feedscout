import { execOn, parseResolvedUrl, parseUrl, type ResolvedUrl } from 'trousse'
import { vbulletin, vbulletinLegacy } from 'urlatlas'
import { type PlatformFeedOptions, withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { defaultReadLink, getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { getCookieNames, hasMarker } from '../../common/utils/markers.js'
import { findScriptUrl } from '../../common/utils/pages.js'

// Discoverability: Discoverable without handler.

// The install root as the scheme, host and base a feed build takes.
export type VbulletinRoot = Pick<PlatformFeedOptions, 'values' | 'rawValues'>

export type VbulletinPage = {
  version: 4 | 5
  root: VbulletinRoot
  forumId?: string
  blogUserId?: string
  isBlogs?: boolean
}

const coreScriptRegex = /\/clientscript\/vbulletin-core\.js/i
const rollupScriptRegex = /(?:^|\/)js\/header-rollup(?:-\d+)?\.js/i
// vBulletin 5 and 6.0 print `"channelid": "{id}"` in `pageData`,
// 6.1 and later `data-channelid='{id}'`.
const channelIdRegex = /(?:"channelid":\s*"|data-channelid=['"])(\d+)/

const vbulletinFeeds = withHintLabels(vbulletin.feeds)
const vbulletinLegacyFeeds = withHintLabels(vbulletinLegacy.feeds)

// vBulletin 4 prints `clientscript/vbulletin-core.js` as an absolute URL under the forum root.
// vBulletin 5 and 6 print `js/header-rollup-{version}.js` or `js/header-rollup.js?c={hash}`
// relative to a `<base>` at the root.
const getScriptSrc = (
  content: string | undefined,
  srcRegex: RegExp,
  readLink: ReadLinkFn,
): ResolvedUrl | undefined => {
  return findScriptUrl(content, readLink, (url) => srcRegex.test(url))
}

export const isVbulletinHtml = (
  content: string,
  readLink: ReadLinkFn = defaultReadLink,
): boolean => {
  return (
    getScriptSrc(content, coreScriptRegex, readLink) !== undefined ||
    getScriptSrc(content, rollupScriptRegex, readLink) !== undefined
  )
}

// vBulletin 3 to 6 set `{prefix}lastvisit` and `{prefix}lastactivity`, the board picks the prefix.
export const isVbulletinHeaders = (headers: Headers): boolean => {
  const names = getCookieNames(headers)

  return names.some((name) => {
    if (!name.endsWith('lastvisit')) {
      return false
    }

    const prefix = name.slice(0, -'lastvisit'.length)

    return names.includes(`${prefix}lastactivity`)
  })
}

// The install root a page or script URL names, from the path in front of the route. A script URL
// counts only as the row it is read for, so a PageSpeed-renamed core script names no root.
const getRoot = (url: URL, key?: string): VbulletinRoot | undefined => {
  const page = vbulletin.pages.readUrl(url.href, { isAnyHost: true })

  if (!page || (key && page.key !== key)) {
    return
  }

  const { scheme, host, base } = page.values

  return { values: { scheme, host, base }, rawValues: { base: page.rawValues?.base } }
}

// vBulletin 5 and 6 serve `external?type=rss2` and have no `external.php`.
const getVbulletin5Page = (
  content: string | undefined,
  readLink: ReadLinkFn,
): VbulletinPage | undefined => {
  const rollupScriptUrl = parseResolvedUrl(getScriptSrc(content, rollupScriptRegex, readLink))

  if (!rollupScriptUrl) {
    return
  }

  const root = getRoot(rollupScriptUrl, 'rollup')

  if (!root) {
    return
  }

  const channelId = execOn(channelIdRegex, content)?.[1]

  // The root channel, id 1, serves the same items as the site feed.
  if (channelId && channelId !== '1') {
    return { version: 5, root, forumId: channelId }
  }

  return { version: 5, root }
}

// A rewritten page URL such as `/other-gps-systems.html` names no install root.
const getVbulletin4Root = (
  parsedUrl: URL,
  content: string | undefined,
  readLink: ReadLinkFn,
): VbulletinRoot => {
  const coreScriptUrl = parseResolvedUrl(getScriptSrc(content, coreScriptRegex, readLink))
  const coreScriptRoot = coreScriptUrl ? getRoot(coreScriptUrl, 'asset') : undefined

  if (coreScriptRoot) {
    return coreScriptRoot
  }

  // Every page URL reads as some row, so the origin only satisfies the type.
  const origin = { values: { scheme: parsedUrl.protocol.slice(0, -1), host: parsedUrl.host } }

  return getRoot(parsedUrl) ?? origin
}

const getVbulletinPage = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn,
): VbulletinPage | undefined => {
  // biome-ignore lint/plugin/noUrlHookBypass: The page url came through the url hooks in the Platform method.
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  const vbulletin5Page = getVbulletin5Page(content, readLink)

  if (vbulletin5Page) {
    return vbulletin5Page
  }

  // Friendly URLs name the forum or the blog's member as `?{id}-{title}` or `?{id}`, and plain
  // ones as `?f={id}` or `?u={id}`.
  const page = vbulletin.pages.readUrl(url, { isAnyHost: true })

  return {
    version: 4,
    root: getVbulletin4Root(parsedUrl, content, readLink),
    forumId: page?.key === 'forum' ? page.values.forumId : undefined,
    blogUserId: page?.key === 'blog' ? page.values.userId : undefined,
    isBlogs: page?.key === 'blogs',
  }
}

export const vbulletinHandler: PlatformHandler = {
  match: (url, context = {}) => {
    const markers = { html: isVbulletinHtml, headers: isVbulletinHeaders }

    return hasMarker(context.content, context.headers, markers, getReadLink(url, context))
  },

  resolve: (url, context = {}) => {
    const page = getVbulletinPage(url, context.content, getReadLink(url, context))

    if (!page) {
      return []
    }

    const feeds = page.version === 5 ? vbulletinFeeds : vbulletinLegacyFeeds

    if (page.forumId) {
      return [
        feeds.getFeedEntry('forum', {
          values: { ...page.root.values, forumId: page.forumId },
          rawValues: page.root.rawValues,
        }),
        feeds.getFeedEntry('site', page.root),
      ]
    }

    // Only vBulletin 3 and 4 serve `blog_external.php`.
    if (page.blogUserId) {
      return [
        vbulletinLegacyFeeds.getFeedEntry('blog', {
          values: { ...page.root.values, userId: page.blogUserId },
          rawValues: page.root.rawValues,
        }),
        vbulletinLegacyFeeds.getFeedEntry('blogs', page.root),
        vbulletinLegacyFeeds.getFeedEntry('site', page.root),
      ]
    }

    if (page.isBlogs) {
      return [
        vbulletinLegacyFeeds.getFeedEntry('blogs', page.root),
        vbulletinLegacyFeeds.getFeedEntry('site', page.root),
      ]
    }

    return [feeds.getFeedEntry('site', page.root)]
  },
}
