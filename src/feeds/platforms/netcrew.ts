import { DomUtils } from 'htmlparser2'
import { netcrew } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { defaultReadLink, getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { hasMarker, hasRowText } from '../../common/utils/markers.js'
import { findElement, findScriptUrl, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: updates.

const styleImportRegex = /@import\s+url\(["']?\/ssi\/css\//i

const feeds = withHintLabels(netcrew.feeds)

const readAssetKey = (assetUrl: string | undefined): string | undefined => {
  return netcrew.pages.readUrl(assetUrl ?? '', { isAnyHost: true })?.key
}

// Every NetCrew CMS template loads its search script from `/ssi/js/search-trend.js` and its styles
// from `/ssi/css/` at the site root.
export const isNetcrewHtml = (content: string, readLink: ReadLinkFn = defaultReadLink): boolean => {
  if (!hasRowText(content, readLink, netcrew.pages, 'script')) {
    return false
  }

  const scriptUrl = findScriptUrl(content, readLink, (url) => readAssetKey(url) === 'script')
  const stylesheet = findElement(content, (element) => {
    if (element.name === 'link') {
      return readAssetKey(readLinkAttribute(element, 'href', readLink)) === 'stylesheet'
    }

    // Some templates load every stylesheet through an import in a style element.
    if (element.name === 'style') {
      return styleImportRegex.test(DomUtils.textContent(element))
    }

    return false
  })

  return scriptUrl !== undefined && stylesheet !== undefined
}

// Section feeds are named by internal ids the page url does not carry, so only the home page is
// read. A section page links its own feed.
const isHomePage = (url: string): boolean => {
  return netcrew.pages.readUrl(url, { isAnyHost: true })?.key === 'home'
}

export const netcrewHandler: PlatformHandler = {
  match: (url, context = {}) => {
    const { content, headers } = context

    if (!hasMarker(content, headers, { html: isNetcrewHtml }, getReadLink(url, context))) {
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
