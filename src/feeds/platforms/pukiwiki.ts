import { endsWithAnyOf, parseUrl } from 'trousse'
import { pukiwiki } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, getCookieNames, hasMarker } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type PukiwikiPage = { kind: 'wiki'; scriptUrl: string }

// PukiWiki 1.4 serves the default stylesheet as `pukiwiki.css.php`, 1.5 as `pukiwiki.css`.
const stylesheetRegex = /(?:^|\/)pukiwiki\.css(?:\.php)?(?:[?#]|$)/i
// Quick Homepage Maker, a PukiWiki fork, numbers its session cookie per install.
const sessionCookieRegex = /^QHMSSID\d*$/
const skinRootRegex = /^(.*?\/)skin\//i

const feeds = withHintLabels(pukiwiki.feeds)

export const isPukiwikiHtml = (content: string): boolean => {
  const stylesheet = findElement(content, (element) => {
    return element.name === 'link' && stylesheetRegex.test(element.attribs.href ?? '')
  })

  return stylesheet !== undefined
}

export const isPukiwikiHeaders = (headers: Headers): boolean => {
  return getCookieNames(headers).some((name) => sessionCookieRegex.test(name))
}

// Most pages are a query on the wiki's script, `index.php` or its directory, so the page's path is
// the script. A rewrite install serves pages as paths, where `?cmd=rss` answers with the page
// itself, so the root comes from the default stylesheet. It names the root only when it sits in a
// `skin/` directory above the page: wiki farms share a `skin/` elsewhere, and some sites move it.
export const getPukiwikiPage = (
  url: string,
  content: string | undefined,
): PukiwikiPage | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  const { origin, pathname } = parsedUrl
  const stylesheet = findElement(content, (element) => {
    return element.name === 'link' && stylesheetRegex.test(element.attribs.href ?? '')
  })
  const stylesheetUrl = stylesheet?.attribs.href
    ? parseUrl(stylesheet.attribs.href, url)
    : undefined

  const root =
    stylesheetUrl?.origin === origin ? stylesheetUrl.pathname.match(skinRootRegex)?.[1] : undefined

  if (endsWithAnyOf(pathname, '.php') || !root || !pathname.startsWith(root)) {
    return { kind: 'wiki', scriptUrl: `${origin}${pathname}` }
  }

  return { kind: 'wiki', scriptUrl: `${origin}${root}` }
}

export const pukiwikiHandler: PlatformHandler = {
  match: (url, content, headers) => {
    return hasMarker(content, headers, { html: isPukiwikiHtml, headers: isPukiwikiHeaders }, url)
  },

  resolve: (url, content) => {
    const page = getPukiwikiPage(url, content)
    const pageFeeds = feeds.forSite(url)

    if (!page || !pageFeeds) {
      return []
    }

    const directoryUrl = parseUrl('./', page.scriptUrl)?.href

    if (!directoryUrl) {
      return []
    }

    const script = page.scriptUrl.slice(directoryUrl.length) || undefined

    return [pageFeeds.getFeedEntry('recent-changes', { values: { root: directoryUrl, script } })]
  },
}
