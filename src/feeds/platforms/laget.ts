import { getPathSegments, isHostOf, isHostOrSubdomainOf } from 'trousse'
import { laget } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, hasMarker } from '../../common/utils.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: news.

export type LagetUrl = { kind: 'team'; team: string }

const hosts = laget.hosts.exact
const domains = laget.hosts.tenant

// A bare `laget.se` also matches other domains, such as `snickeribolaget.se`.
const lagetAssetRegex = /^(?:https?:)?\/\/[a-z]-content\.laget\.se\//i

const assetTags = ['link', 'script']

const feeds = withHintLabels(laget.feeds)

// Both club templates load their stylesheets and scripts from the asset host, on an own domain too.
export const isLagetHtml = (content: string): boolean => {
  const asset = findElement(content, (element) => {
    const source = element.attribs.href ?? element.attribs.src ?? ''

    return assetTags.includes(element.name) && lagetAssetRegex.test(source)
  })

  return asset !== undefined
}

export const parseLagetUrl = (url: string): LagetUrl | undefined => {
  if (!isHostOf(url, hosts)) {
    return
  }

  const [team] = getPathSegments(url)

  if (!team || team.includes('.')) {
    return
  }

  return { kind: 'team', team }
}

export const lagetHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (isHostOrSubdomainOf(url, domains)) {
      return parseLagetUrl(url) !== undefined
    }

    return hasMarker(content, headers, { html: isLagetHtml })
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
