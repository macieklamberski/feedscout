import { isHostOrSubdomainOf, resolveUrl } from 'trousse'
import { laget } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, hasMarker } from '../../common/utils.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: news.

export type LagetUrl = { kind: 'team'; team: string }

const domains = laget.hosts.tenant

const assetTags = ['link', 'script']

const feeds = withHintLabels(laget.feeds)

// Both club templates load their stylesheets and scripts from the asset host, on an own domain too.
export const isLagetHtml = (content: string): boolean => {
  const asset = findElement(content, (element) => {
    if (!assetTags.includes(element.name)) {
      return false
    }

    // A protocol-relative source takes its scheme from the base, and a relative one reads no asset.
    const source = resolveUrl(element.attribs.href ?? element.attribs.src ?? '', 'https://laget.se')

    return source !== undefined && laget.pages.readUrl(source)?.key === 'asset'
  })

  return asset !== undefined
}

export const parseLagetUrl = (url: string): LagetUrl | undefined => {
  const page = laget.pages.readUrl(url)

  if (page?.key !== 'team') {
    return
  }

  return { kind: 'team', team: page.values.team }
}

export const lagetHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (isHostOrSubdomainOf(url, domains)) {
      return parseLagetUrl(url) !== undefined
    }

    return hasMarker(content, headers, { html: isLagetHtml }, url)
  },

  resolve: (url) => {
    const parsed = parseLagetUrl(url)

    if (parsed) {
      // The team page links its feed with the team spelled as the request spelled it.
      const rawValues = laget.pages.readUrl(url)?.rawValues

      return [feeds.getFeedEntry('news', { values: { team: parsed.team }, rawValues })]
    }

    const page = feeds.forSite(url)

    if (isHostOrSubdomainOf(url, domains) || !page) {
      return []
    }

    return [page.getFeedEntry('news')]
  },

  getFeedHint: feeds.getFeedHint,
}
