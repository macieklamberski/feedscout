import { isAnyOf } from 'trousse'
import { shinobi } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findElement, hasMarker } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type ShinobiUrl = { kind: 'blog'; blog: string }

const feeds = withHintLabels(shinobi.feeds)

// Every blog page prints the Ninja Blog banner, whose logo loads from the blog's own host.
export const isShinobiHtml = (content: string): boolean => {
  const logo = findElement(content, (element) => {
    return element.name === 'img' && isAnyOf(element.attribs.src, '/admin/img/blogheader_logo.png')
  })

  return logo !== undefined
}

export const parseShinobiUrl = (url: string): ShinobiUrl | undefined => {
  const page = shinobi.pages.readUrl(url)

  if (page?.key !== 'blog') {
    return
  }

  return { kind: 'blog', blog: page.values.blog }
}

export const shinobiHandler: PlatformHandler = {
  match: (url, content, headers) => {
    // Ninja Blog serves its blogs as subdomains of 101 domains. Only its branded one is listed, and
    // a blog on any other is known by the banner its pages print.
    if (!shinobi.isOwnHost(url)) {
      return hasMarker(content, headers, { html: isShinobiHtml }, url)
    }

    return parseShinobiUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = feeds.forSite(url)

    if (!page || (shinobi.isOwnHost(url) && !parseShinobiUrl(url))) {
      return []
    }

    return [
      page.getFeedEntry('posts', { format: 'rss' }),
      page.getFeedEntry('posts', { format: 'atom' }),
      page.getFeedEntry('posts', { format: 'rdf' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
