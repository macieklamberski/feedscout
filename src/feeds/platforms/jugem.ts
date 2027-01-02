import { isHostOrSubdomainOf } from 'trousse'
import { jugem } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { defaultReadLink, getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { hasMarker, hasRowText } from '../../common/utils/markers.js'
import { findElement, readLinkAttribute } from '../../common/utils/pages.js'

// Discoverability: Discoverable without handler.

export type JugemUrl =
  | { kind: 'blog'; blog: string }
  | { kind: 'theme'; category: string; theme: string }
  | { kind: 'customDomain' }

const domains = jugem.hosts.tenant

const feeds = withHintLabels(jugem.feeds)

const isJugemAsset = (assetUrl: string | undefined): boolean => {
  if (jugem.pages.readUrl(assetUrl ?? '')?.key === 'asset') {
    return true
  }

  // A custom domain serves the cookie script from its own host, which the table does not list.
  return jugem.pages.readUrl(assetUrl ?? '', { isAnyHost: true })?.key === 'asset'
}

// Every blog template loads its favicon or scripts from imaging.jugem.jp, or the cookie script by
// its relative path, on a custom domain too. A blog page sits at the host root.
export const isJugemHtml = (content: string, readLink: ReadLinkFn = defaultReadLink): boolean => {
  if (!hasRowText(content, readLink, jugem.pages, 'asset')) {
    return false
  }

  const asset = findElement(content, (element) => {
    if (element.name === 'link') {
      return isJugemAsset(readLinkAttribute(element, 'href', readLink))
    }

    if (element.name === 'script') {
      return isJugemAsset(readLinkAttribute(element, 'src', readLink))
    }

    return false
  })

  return asset !== undefined
}

export const parseJugemUrl = (url: string): JugemUrl | undefined => {
  if (!isHostOrSubdomainOf(url, domains)) {
    return { kind: 'customDomain' }
  }

  const page = jugem.pages.readUrl(url)

  // A portal theme page, /theme/c{n}/{id}/, lists posts from many blogs under one theme.
  if (page?.key === 'theme') {
    return { kind: 'theme', category: page.values.category, theme: page.values.theme }
  }

  if (page?.key !== 'blog' || !page.values.blog) {
    return
  }

  return { kind: 'blog', blog: page.values.blog }
}

export const jugemHandler: PlatformHandler = {
  match: (url, context = {}) => {
    const { content, headers } = context

    const parsed = parseJugemUrl(url)

    if (parsed?.kind === 'customDomain') {
      return hasMarker(content, headers, { html: isJugemHtml }, getReadLink(url, context))
    }

    return parsed !== undefined
  },

  resolve: (url) => {
    const parsed = parseJugemUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    if (parsed.kind === 'theme') {
      return [
        page.getFeedEntry('theme', {
          values: { category: parsed.category, theme: parsed.theme },
          format: 'rdf',
        }),
      ]
    }

    return [
      page.getFeedEntry('posts', { format: 'rdf' }),
      page.getFeedEntry('posts', { format: 'atom' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
