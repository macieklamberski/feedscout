import { endsWithAnyOf, getOrigin, parseResolvedUrl, parseUrl } from 'trousse'
import { pukiwiki } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { defaultReadLink, getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { getCookieNames, hasMarker } from '../../common/utils/markers.js'
import { type Element, findElement, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Discoverable without handler.

export type PukiwikiPage = { kind: 'wiki'; base: Array<string>; script?: string }

// PukiWiki 1.4 serves the default stylesheet as `pukiwiki.css.php`, 1.5 as `pukiwiki.css`.
const stylesheetRegex = /(?:^|\/)pukiwiki\.css(?:\.php)?(?:[?#]|$)/i
// Quick Homepage Maker, a PukiWiki fork, numbers its session cookie per install.
const sessionCookieRegex = /^QHMSSID\d*$/

// The default stylesheet in a `skin/` directory, or in a theme folder under it.
const skinKeys = ['skin-stylesheet', 'skin']

const feeds = withHintLabels(pukiwiki.feeds)

const findStylesheet = (content: string | undefined, readLink: ReadLinkFn): Element | undefined => {
  return findElement(content, (element) => {
    return (
      element.name === 'link' &&
      stylesheetRegex.test(readLinkAttribute(element, 'href', readLink) ?? '')
    )
  })
}

export const isPukiwikiHtml = (
  content: string,
  readLink: ReadLinkFn = defaultReadLink,
): boolean => {
  return findStylesheet(content, readLink) !== undefined
}

export const isPukiwikiHeaders = (headers: Headers): boolean => {
  return getCookieNames(headers).some((name) => sessionCookieRegex.test(name))
}

// The default stylesheet names the root only when it sits in a `skin/` directory on the page's
// origin: wiki farms share a `skin/` elsewhere, and some sites move it.
const getSkinBase = (
  content: string | undefined,
  readLink: ReadLinkFn,
): Array<string> | undefined => {
  const stylesheetUrl = parseResolvedUrl(
    readLinkAttribute(findStylesheet(content, readLink), 'href', readLink),
  )

  if (!stylesheetUrl || stylesheetUrl.origin !== getOrigin(readLink('/'))) {
    return
  }

  const skin = pukiwiki.pages.readUrl(stylesheetUrl.href, { isAnyHost: true })

  if (!skin || !skinKeys.includes(skin.key)) {
    return
  }

  return skin.values.base ?? []
}

// Most pages are a query on the wiki's script, `index.php` or its directory, so the page's path is
// the script. A rewrite install serves pages as paths, where `?cmd=rss` answers with the page
// itself, so the root comes from the default stylesheet when the page sits under it.
export const getPukiwikiPage = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn = getReadLink(url, undefined),
): PukiwikiPage | undefined => {
  // biome-ignore lint/plugin/noUrlHookBypass: The page url came through the url hooks in the Platform method.
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  const { pathname } = parsedUrl
  const skinBase = endsWithAnyOf(pathname, '.php') ? undefined : getSkinBase(content, readLink)

  if (skinBase && pukiwiki.pages.readUrl(url, { isAnyHost: true, base: skinBase })) {
    return { kind: 'wiki', base: skinBase }
  }

  const directoryPath = pathname.slice(0, pathname.lastIndexOf('/') + 1)
  const page = pukiwiki.pages.readUrl(url, { isAnyHost: true, base: directoryPath })

  return {
    kind: 'wiki',
    base: page?.values.base ?? [],
    script: pathname.slice(directoryPath.length) || undefined,
  }
}

export const pukiwikiHandler: PlatformHandler = {
  match: (url, context = {}) => {
    const markers = { html: isPukiwikiHtml, headers: isPukiwikiHeaders }

    return hasMarker(context.content, context.headers, markers, getReadLink(url, context))
  },

  resolve: (url, context = {}) => {
    const page = getPukiwikiPage(url, context.content, getReadLink(url, context))
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const { base, script } = page

    return [pageFeeds.getFeedEntry('recent-changes', { values: { base, script } })]
  },
}
