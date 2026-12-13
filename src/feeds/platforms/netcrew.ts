import { DomUtils } from 'htmlparser2'
import { netcrew } from 'urlatlas'
import type { DiscoverResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, hasMarker, repairAndResolveUrl } from '../../common/utils.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: updates.

const styleImportRegex = /@import\s+url\(["']?\/ssi\/css\//i

const feeds = withHintLabels(netcrew.feeds)

const readAssetKey = (
  href: string | undefined,
  url: string | undefined,
  resolveUrlFn?: DiscoverResolveUrlFn,
): string | undefined => {
  return netcrew.pages.readUrl(repairAndResolveUrl(href ?? '', url, resolveUrlFn) ?? '', {
    isAnyHost: true,
  })?.key
}

// Every NetCrew CMS template loads its search script from `/ssi/js/search-trend.js` and its styles
// from `/ssi/css/` at the site root.
export const isNetcrewHtml = (
  content: string,
  url?: string,
  resolveUrlFn?: DiscoverResolveUrlFn,
): boolean => {
  const script = findElement(content, (element) => {
    return (
      element.name === 'script' && readAssetKey(element.attribs.src, url, resolveUrlFn) === 'script'
    )
  })
  const stylesheet = findElement(content, (element) => {
    if (element.name === 'link') {
      return readAssetKey(element.attribs.href, url, resolveUrlFn) === 'stylesheet'
    }

    // Some templates load every stylesheet through an import in a style element.
    if (element.name === 'style') {
      return styleImportRegex.test(DomUtils.textContent(element))
    }

    return false
  })

  return script !== undefined && stylesheet !== undefined
}

// Section feeds are named by internal ids the page url does not carry, so only the home page is
// read. A section page links its own feed.
const isHomePage = (url: string): boolean => {
  return netcrew.pages.readUrl(url, { isAnyHost: true })?.key === 'home'
}

export const netcrewHandler: PlatformHandler = {
  match: (url, { content, headers, resolveUrlFn } = {}) => {
    if (!hasMarker(content, headers, { html: isNetcrewHtml }, url, resolveUrlFn)) {
      return false
    }

    return isHomePage(url)
  },

  resolve: (url) => {
    const pageFeeds = feeds.forSite(url)

    if (!isHomePage(url) || !pageFeeds) {
      return []
    }

    return [pageFeeds.getFeedSpellings('updates')]
  },
}
