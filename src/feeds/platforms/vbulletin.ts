import { getOrigin, parseUrl } from 'trousse'
import { vbulletin, vbulletinLegacy } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, getCookieNames, hasMarker } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type VbulletinPage = { version: 4 | 5; root: string; forumId?: string }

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
const getScriptSrc = (content: string | undefined, srcRegex: RegExp): string | undefined => {
  const script = findElement(content, (element) => {
    return element.name === 'script' && srcRegex.test(element.attribs.src ?? '')
  })

  return script?.attribs.src
}

export const isVbulletinHtml = (content: string): boolean => {
  return (
    getScriptSrc(content, coreScriptRegex) !== undefined ||
    getScriptSrc(content, rollupScriptRegex) !== undefined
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
const getRootUrl = (url: URL, key?: string): string | undefined => {
  const origin = getOrigin(url)
  const page = vbulletin.pages.readUrl(url.href, { isAnyHost: true })
  const base = page?.rawValues?.base

  if (!origin || (key && page?.key !== key)) {
    return
  }

  return `${origin}${Array.isArray(base) ? `/${base.join('/')}` : ''}`
}

// vBulletin 5 and 6 serve `external?type=rss2` and have no `external.php`.
const getVbulletin5Page = (url: string, content: string | undefined): VbulletinPage | undefined => {
  const rollupScriptSrc = getScriptSrc(content, rollupScriptRegex)

  if (!rollupScriptSrc) {
    return
  }

  const baseElement = findElement(content, (element) => {
    return element.name === 'base'
  })
  const baseUrl = parseUrl(baseElement?.attribs.href, url) ?? url
  const rollupScriptUrl = parseUrl(rollupScriptSrc, baseUrl)

  if (!rollupScriptUrl) {
    return
  }

  const root = getRootUrl(rollupScriptUrl, 'rollup')

  if (!root) {
    return
  }

  const channelId = content?.match(channelIdRegex)?.[1]

  // The root channel, id 1, serves the same items as the site feed.
  if (channelId && channelId !== '1') {
    return { version: 5, root, forumId: channelId }
  }

  return { version: 5, root }
}

// A rewritten page URL such as `/other-gps-systems.html` names no install root.
const getVbulletin4RootUrl = (parsedUrl: URL, content: string | undefined): string => {
  const coreScriptSrc = getScriptSrc(content, coreScriptRegex)
  const coreScriptUrl = coreScriptSrc ? parseUrl(coreScriptSrc, parsedUrl) : undefined
  const coreScriptRoot = coreScriptUrl ? getRootUrl(coreScriptUrl, 'asset') : undefined

  if (coreScriptRoot) {
    return coreScriptRoot
  }

  return getRootUrl(parsedUrl) ?? parsedUrl.origin
}

const getVbulletinPage = (url: string, content: string | undefined): VbulletinPage | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  const vbulletin5Page = getVbulletin5Page(url, content)

  if (vbulletin5Page) {
    return vbulletin5Page
  }

  // Friendly URLs name the forum as `?{id}-{title}` or `?{id}`, and plain ones as `?f={id}`.
  const page = vbulletin.pages.readUrl(url, { isAnyHost: true })

  return {
    version: 4,
    root: getVbulletin4RootUrl(parsedUrl, content),
    forumId: page?.key === 'forum' ? page.values.forumId : undefined,
  }
}

export const vbulletinHandler: PlatformHandler = {
  match: (url, content, headers) => {
    return hasMarker(content, headers, { html: isVbulletinHtml, headers: isVbulletinHeaders }, url)
  },

  resolve: (url, content) => {
    const page = getVbulletinPage(url, content)

    if (!page) {
      return []
    }

    const feeds = page.version === 5 ? vbulletinFeeds : vbulletinLegacyFeeds

    if (page.forumId) {
      return [
        feeds.getFeedEntry('forum', { values: { root: page.root, forumId: page.forumId } }),
        feeds.getFeedEntry('site', { values: { root: page.root } }),
      ]
    }

    return [feeds.getFeedEntry('site', { values: { root: page.root } })]
  },
}
