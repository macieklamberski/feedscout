import { webnode } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, hasMarker } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: articles.
// Handler needed for: section.

export type WebnodeUrl = { kind: 'section'; section: string } | { kind: 'site' }

const clientScriptPrefix = 'https://d11bh4d8fhuq47.cloudfront.net/_system/client/'

const feeds = withHintLabels(webnode.feeds)

// The classic editor loads its client script from this host on every page. Webnode 2 pages load
// none of it and serve no feeds.
export const isWebnodeHtml = (content: string): boolean => {
  const script = findElement(content, (element) => {
    return element.name === 'script' && (element.attribs.src ?? '').startsWith(clientScriptPrefix)
  })

  return script !== undefined
}

// A section feed is named after its articles block, which takes the page's slug, at any depth.
// A repeated name gets a number suffix the URL does not show, and that page gets the unnumbered
// feed.
export const parseWebnodeUrl = (url: string): WebnodeUrl => {
  const page = webnode.pages.readUrl(url, { isAnyHost: true })

  if (page?.key !== 'section') {
    return { kind: 'site' }
  }

  return { kind: 'section', section: page.values.section }
}

export const webnodeHandler: PlatformHandler = {
  match: (url, content, headers) => {
    return hasMarker(content, headers, { html: isWebnodeHtml }, url)
  },

  resolve: (url) => {
    const parsed = parseWebnodeUrl(url)
    const page = feeds.forSite(url)

    if (!page) {
      return []
    }

    if (parsed.kind === 'section') {
      return [
        page.getFeedEntry('section', {
          values: { section: parsed.section },
          rawValues: webnode.pages.readUrl(url, { isAnyHost: true })?.rawValues,
        }),
        page.getFeedEntry('articles'),
      ]
    }

    return [page.getFeedEntry('articles')]
  },

  getFeedHint: feeds.getFeedHint,
}
