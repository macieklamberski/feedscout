import { endsWithAnyOf, parseUrl } from 'trousse'
import { pukiwiki } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { type Element, findElement, getCookieNames, hasMarker } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type PukiwikiPage = { kind: 'wiki'; base: Array<string>; script?: string }

// PukiWiki 1.4 serves the default stylesheet as `pukiwiki.css.php`, 1.5 as `pukiwiki.css`.
const stylesheetRegex = /(?:^|\/)pukiwiki\.css(?:\.php)?(?:[?#]|$)/i
// Quick Homepage Maker, a PukiWiki fork, numbers its session cookie per install.
const sessionCookieRegex = /^QHMSSID\d*$/

// The default stylesheet in a `skin/` directory, or in a theme folder under it.
const skinKeys = ['skin-stylesheet', 'skin']

const feeds = withHintLabels(pukiwiki.feeds)

const findStylesheet = (content: string | undefined): Element | undefined => {
  return findElement(content, (element) => {
    return element.name === 'link' && stylesheetRegex.test(element.attribs.href ?? '')
  })
}

export const isPukiwikiHtml = (content: string): boolean => {
  return findStylesheet(content) !== undefined
}

export const isPukiwikiHeaders = (headers: Headers): boolean => {
  return getCookieNames(headers).some((name) => sessionCookieRegex.test(name))
}

// The default stylesheet names the root only when it sits in a `skin/` directory on the page's
// origin: wiki farms share a `skin/` elsewhere, and some sites move it.
const getSkinBase = (url: URL, content: string | undefined): Array<string> | undefined => {
  const href = findStylesheet(content)?.attribs.href
  const stylesheetUrl = href ? parseUrl(href, url) : undefined

  if (stylesheetUrl?.origin !== url.origin) {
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
): PukiwikiPage | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  const { pathname } = parsedUrl
  const skinBase = endsWithAnyOf(pathname, '.php') ? undefined : getSkinBase(parsedUrl, content)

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
  match: (url, { content, headers } = {}) => {
    return hasMarker(content, headers, { html: isPukiwikiHtml, headers: isPukiwikiHeaders }, url)
  },

  resolve: (url, { content } = {}) => {
    const page = getPukiwikiPage(url, content)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const { base, script } = page

    return [pageFeeds.getFeedEntry('recent-changes', { values: { base, script } })]
  },
}
