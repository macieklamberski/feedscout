import { anyWordMatchesAnyOf } from 'trousse'
import { estranky } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { defaultReadLink, getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { hasMarker } from '../../common/utils/markers.js'
import { findElement, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: homepage-slice, posts.
// Handler needed for: comments, photos, photos-slice.

const assetTags = ['link', 'script']

const feeds = withHintLabels(estranky.feeds)

// Every template loads its stylesheet and `ui.js` from the asset hosts, on a custom domain too.
export const isEstrankyHtml = (
  content: string,
  readLink: ReadLinkFn = defaultReadLink,
): boolean => {
  const asset = findElement(content, (element) => {
    if (!assetTags.includes(element.name)) {
      return false
    }

    // A template loads some assets by a protocol-relative url.
    const assetUrl =
      readLinkAttribute(element, 'href', readLink) ?? readLinkAttribute(element, 'src', readLink)

    return estranky.pages.readUrl(assetUrl ?? '')?.key === 'asset'
  })

  return asset !== undefined
}

// A slice template on a custom domain links the home page slice on the Estranky subdomain.
// An eOldal slice template links its `eoldal.hu` subdomain, which does not resolve, so its
// slices stay on the page's origin.
const getSliceUrl = (url: string, content: string | undefined, readLink: ReadLinkFn): string => {
  const anchor = findElement(content, (element) => {
    if (element.name !== 'a' || !anyWordMatchesAnyOf(element.attribs.rel ?? '', ['feedurl'])) {
      return false
    }

    const href = readLinkAttribute(element, 'href', readLink)

    return estranky.pages.readUrl(href ?? '')?.key === 'site'
  })

  return readLinkAttribute(anchor, 'href', readLink) ?? url
}

export const estrankyHandler: PlatformHandler = {
  match: (url, { content, headers, ...context } = {}) => {
    const isOwnHost = estranky.pages.readUrl(url) !== undefined

    if (
      !isOwnHost &&
      !hasMarker(content, headers, { html: isEstrankyHtml }, getReadLink(url, context))
    ) {
      return false
    }

    // The apex and www run Estranky itself. Every other host is one site.
    const page = estranky.pages.readUrl(url, { isAnyHost: true })

    return page !== undefined && page.key !== 'platform'
  },

  // A site serves the article feeds, the Web Slice feeds or both, by its template, and answers
  // 404 on a set it lacks. Its `photos.xml` and `comments.xml` links serve the posts feed.
  resolve: (url, { content, ...context } = {}) => {
    const siteFeeds = feeds.forSite(url)
    const sliceFeeds = feeds.forSite(getSliceUrl(url, content, getReadLink(url, context)))

    if (!siteFeeds || !sliceFeeds) {
      return []
    }

    return [
      siteFeeds.getFeedEntry('posts'),
      siteFeeds.getFeedEntry('photos'),
      siteFeeds.getFeedEntry('comments'),
      sliceFeeds.getFeedEntry('homepage-slice'),
      sliceFeeds.getFeedEntry('photos-slice'),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
