import { goope } from 'urlatlas'
import type { DiscoverResolveUrlFn } from '../../common/types.js'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, hasMarker, repairAndResolveUrl } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type GoopeUrl = {
  kind: 'freeSite' | 'site'
  site?: string
  isMemberPage: boolean
  isAssociationPage: boolean
}

const feeds = withHintLabels(goope.feeds)

const isQrCode = (src: string | undefined, resolveUrlFn?: DiscoverResolveUrlFn): boolean => {
  return (
    goope.pages.readUrl(repairAndResolveUrl(src ?? '', undefined, resolveUrlFn) ?? '')?.key === 'qr'
  )
}

const isGoopeAsset = (href: string | undefined, resolveUrlFn?: DiscoverResolveUrlFn): boolean => {
  return (
    goope.pages.readUrl(repairAndResolveUrl(href ?? '', undefined, resolveUrlFn) ?? '')?.key ===
    'asset'
  )
}

// Every theme prints the site's QR code from r.goope.jp unless the owner hides it, and a favicon
// uploaded to the site loads from cdn.goope.jp.
export const isGoopeHtml = (content: string, resolveUrlFn?: DiscoverResolveUrlFn): boolean => {
  const element = findElement(content, (element) => {
    if (element.name === 'img') {
      return isQrCode(element.attribs.src, resolveUrlFn)
    }

    if (element.name === 'link') {
      return isGoopeAsset(element.attribs.href, resolveUrlFn)
    }

    return false
  })

  return element !== undefined
}

export const parseGoopeUrl = (url: string): GoopeUrl | undefined => {
  // The any-host rows read r.goope.jp as a custom domain, so its own rows are read first.
  const ownPage = goope.pages.readUrl(url)

  if (ownPage?.key === 'site' || ownPage?.key === 'association' || ownPage?.key === 'members') {
    return {
      kind: 'freeSite',
      site: ownPage.values.site,
      isMemberPage: ownPage.key === 'members',
      isAssociationPage: ownPage.key !== 'site',
    }
  }

  // The root of r.goope.jp redirects to goope.jp.
  if (ownPage) {
    return
  }

  const page = goope.pages.readUrl(url, { isAnyHost: true })

  if (!page) {
    return
  }

  return {
    kind: 'site',
    isMemberPage: page.key === 'members',
    isAssociationPage: page.key === 'members' || page.key === 'association',
  }
}

export const goopeHandler: PlatformHandler = {
  match: (url, { content, headers, resolveUrlFn } = {}) => {
    const parsed = parseGoopeUrl(url)

    if (parsed?.kind === 'site') {
      const markers = { html: (page: string) => isGoopeHtml(page, resolveUrlFn) }

      return hasMarker(content, headers, markers, url)
    }

    return parsed !== undefined
  },

  resolve: (url) => {
    const parsed = parseGoopeUrl(url)

    if (!parsed) {
      return []
    }

    const pageFeeds = feeds.forSite(url)

    if (!pageFeeds) {
      return []
    }

    const params = { site: parsed.site }
    const rawValues = goope.pages.readUrl(url)?.rawValues

    // A chamber of commerce site collects its members' news under /shokokai/member.
    if (parsed.isMemberPage) {
      return [
        pageFeeds.getFeedEntry('member-news', { values: params, rawValues, format: 'rdf' }),
        pageFeeds.getFeedEntry('news', { values: params, rawValues, format: 'rdf' }),
      ]
    }

    if (parsed.isAssociationPage) {
      return [
        pageFeeds.getFeedEntry('association-news', { values: params, rawValues, format: 'rdf' }),
        pageFeeds.getFeedEntry('news', { values: params, rawValues, format: 'rdf' }),
      ]
    }

    return [pageFeeds.getFeedEntry('news', { values: params, rawValues, format: 'rdf' })]
  },

  getFeedHint: feeds.getFeedHint,
}
