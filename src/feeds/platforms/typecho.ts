import { getOrigin } from 'trousse'
import { typecho } from 'urlatlas'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { type PlatformFeedOptions, withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import {
  defaultReadLink,
  getReadLink,
  type ReadLinkFn,
  readPageUrl,
} from '../../common/utils/links.js'
import { hasMarker, hasRowText, isRootOfPage } from '../../common/utils/markers.js'
import {
  type Element,
  findElement,
  hasMetaContent,
  readLinkAttribute,
} from '../../common/utils/pages.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: page, posts.
// Handler needed for: comments.

export type TypechoPage = { kind: 'home' | 'page'; base: Array<string> }

const assetTags = ['link', 'script']
const formats: Array<DiscoverUriHint['format']> = ['rss', 'rdf', 'atom']

const feeds = withHintLabels(typecho.feeds)

type TypechoFeedKey = Parameters<typeof feeds.getFeedSpellings>[0]
type TypechoSiteFeeds = NonNullable<ReturnType<typeof feeds.forSite>>

const getAssetUrl = (element: Element, readLink: ReadLinkFn): string | undefined => {
  return readLinkAttribute(element, 'href', readLink) ?? readLinkAttribute(element, 'src', readLink)
}

const isAssetUrl = (assetUrl: string | undefined): boolean => {
  return typecho.pages.readUrl(assetUrl ?? '', { isAnyHost: true })?.key === 'asset'
}

// Typecho serves theme and plugin assets under the site root, as in
// `https://example.com/blog/usr/themes/default/style.css`, so the asset names the root.
const findAsset = (content: string | undefined, readLink: ReadLinkFn): Element | undefined => {
  if (!hasRowText(content, readLink, typecho.pages, 'asset')) {
    return
  }

  return findElement(content, (element) => {
    return assetTags.includes(element.name) && isAssetUrl(getAssetUrl(element, readLink))
  })
}

export const isTypechoHtml = (content: string, readLink: ReadLinkFn = defaultReadLink): boolean => {
  return findAsset(content, readLink) !== undefined
}

export const getTypechoPage = (
  url: string,
  content: string | undefined,
  readLink: ReadLinkFn = getReadLink(url, undefined),
): TypechoPage | undefined => {
  const asset = findAsset(content, readLink)
  const assetUrl = asset ? getAssetUrl(asset, readLink) : undefined
  const assetMatch = typecho.pages.readUrl(assetUrl ?? '', { isAnyHost: true })

  if (!content || assetMatch?.key !== 'asset') {
    return
  }

  const { base: assetBase } = assetMatch.values
  const base = Array.isArray(assetBase) ? assetBase : []

  // A site can load its theme from a second domain of its own, and the generator tag still names
  // the page as Typecho.
  if (
    !hasMetaContent(content, 'generator', 'Typecho') &&
    !isRootOfPage(getOrigin(assetUrl) ?? '', readPageUrl(url, readLink) ?? '')
  ) {
    return
  }

  // A site without URL rewriting routes every page through `/index.php`, and the home page's
  // pagination, `/page/2/`, redirects its own feed to the posts feed. A page outside the site root
  // reads as nothing.
  const page = typecho.pages.readUrl(url, { isAnyHost: true, base })

  if (!page) {
    return
  }

  return { kind: page.key === 'page' ? 'page' : 'home', base }
}

const getFeedEntries = (
  siteFeeds: TypechoSiteFeeds,
  key: TypechoFeedKey,
  options: PlatformFeedOptions,
): Array<DiscoverUriEntry | undefined> => {
  return formats.map((format) => {
    return siteFeeds.getFeedSpellings(key, { ...options, format })
  })
}

export const typechoHandler: PlatformHandler = {
  match: (url, context = {}) => {
    const { content, headers } = context

    if (!hasMarker(content, headers, { html: isTypechoHtml }, getReadLink(url, context))) {
      return false
    }

    return getTypechoPage(url, content, getReadLink(url, context)) !== undefined
  },

  resolve: (url, context = {}) => {
    const { content } = context

    const page = getTypechoPage(url, content, getReadLink(url, context))
    const siteFeeds = feeds.forSite(url)

    if (!page || !siteFeeds) {
      return []
    }

    const siteOptions = { values: { base: page.base } }

    if (page.kind === 'home') {
      return [
        ...getFeedEntries(siteFeeds, 'posts', siteOptions),
        ...getFeedEntries(siteFeeds, 'comments', siteOptions),
      ]
    }

    // The page's path, as values and as the page wrote them.
    const { values, rawValues } =
      typecho.pages.readUrl(url, { isAnyHost: true, base: page.base }) ?? {}

    return [
      ...getFeedEntries(siteFeeds, 'page', { values, rawValues }),
      ...getFeedEntries(siteFeeds, 'posts', siteOptions),
      ...getFeedEntries(siteFeeds, 'comments', siteOptions),
    ]
  },
}
