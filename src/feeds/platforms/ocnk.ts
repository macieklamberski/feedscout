import { ocnk } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, hasMarker } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type OcnkUrl = { kind: 'shop'; shop: string } | { kind: 'customDomain' }

const cartScriptRegex =
  /^(?:https?:\/\/[^/]+)?\/res\/[^/]+\/js\/(?:ocnk|pack\/ocnk-min)\.js(?:\?|$)/i

const feeds = withHintLabels(ocnk.feeds)

// Every shop template loads the cart script from its `/res/{template}/js/` folder, on a custom
// domain too: `ocnk.js` in the PC templates, `pack/ocnk-min.js` in the responsive ones.
export const isOcnkHtml = (content: string): boolean => {
  const script = findElement(content, (element) => {
    return element.name === 'script' && cartScriptRegex.test(element.attribs.src ?? '')
  })

  return script !== undefined
}

export const parseOcnkUrl = (url: string): OcnkUrl | undefined => {
  if (!ocnk.isOwnHost(url)) {
    return { kind: 'customDomain' }
  }

  const page = ocnk.pages.readUrl(url)

  if (page?.key !== 'shop') {
    return
  }

  return { kind: 'shop', shop: page.values.shop }
}

export const ocnkHandler: PlatformHandler = {
  match: (url, content, headers) => {
    const parsed = parseOcnkUrl(url)

    if (parsed?.kind === 'customDomain') {
      return hasMarker(content, headers, { html: isOcnkHtml }, url)
    }

    return parsed !== undefined
  },

  resolve: (url) => {
    const parsed = parseOcnkUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    return [page.getFeedEntry('products', { format: 'rdf' })]
  },

  getFeedHint: feeds.getFeedHint,
}
