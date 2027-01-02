import { goope } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink, defaultReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { hasMarker, hasRowText } from '../../common/utils/markers.js'
import { findElement, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Discoverable without handler.

export type GoopeUrl = {
  kind: 'freeSite' | 'site'
  site?: string
  isMemberPage: boolean
  isAssociationPage: boolean
}

const feeds = withHintLabels(goope.feeds)

// Every theme prints the site's QR code from r.goope.jp unless the owner hides it, and a favicon
// uploaded to the site loads from cdn.goope.jp.
export const isGoopeHtml = (content: string, readLink: ReadLinkFn = defaultReadLink): boolean => {
  if (
    !hasRowText(content, readLink, goope.pages, 'qr') &&
    !hasRowText(content, readLink, goope.pages, 'asset')
  ) {
    return false
  }

  const element = findElement(content, (element) => {
    if (element.name === 'img') {
      return goope.pages.readUrl(readLinkAttribute(element, 'src', readLink) ?? '')?.key === 'qr'
    }

    if (element.name === 'link') {
      return (
        goope.pages.readUrl(readLinkAttribute(element, 'href', readLink) ?? '')?.key === 'asset'
      )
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
  match: (url, { content, headers, ...context } = {}) => {
    const parsed = parseGoopeUrl(url)

    if (parsed?.kind === 'site') {
      // The asset links are absolute, so they are read with no page to resolve against.
      const readLink = createReadLink(undefined, context.resolveUrlFn)

      return hasMarker(content, headers, { html: isGoopeHtml }, readLink)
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
