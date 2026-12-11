import { getOrigin } from 'trousse'
import { typecho } from 'urlatlas'
import type { DiscoverResolveUrlFn, DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { type PlatformFeedOptions, withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import {
  type Element,
  findElement,
  hasMarker,
  hasMetaContent,
  isRootOfPage,
  repairAndResolveUrl,
} from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: page, posts.
// Handler needed for: comments.

export type TypechoPage = { kind: 'home' | 'page'; base: Array<string> }

const assetTags = ['link', 'script']
const formats: Array<DiscoverUriHint['format']> = ['rss', 'rdf', 'atom']

const feeds = withHintLabels(typecho.feeds)

type TypechoFeedKey = Parameters<typeof feeds.getFeedSpellings>[0]
type TypechoSiteFeeds = NonNullable<ReturnType<typeof feeds.forSite>>

const getAssetUrl = (
  element: Element,
  url: string | undefined,
  resolveUrlFn?: DiscoverResolveUrlFn,
): string | undefined => {
  return repairAndResolveUrl(element.attribs.href ?? element.attribs.src ?? '', url, resolveUrlFn)
}

const isAssetUrl = (assetUrl: string | undefined): boolean => {
  return typecho.pages.readUrl(assetUrl ?? '', { isAnyHost: true })?.key === 'asset'
}

// Typecho serves theme and plugin assets under the site root, as in
// `https://example.com/blog/usr/themes/default/style.css`, so the asset names the root.
const findAsset = (
  content: string | undefined,
  url: string | undefined,
  resolveUrlFn?: DiscoverResolveUrlFn,
): Element | undefined => {
  return findElement(content, (element) => {
    return assetTags.includes(element.name) && isAssetUrl(getAssetUrl(element, url, resolveUrlFn))
  })
}

export const isTypechoHtml = (
  content: string,
  url?: string,
  resolveUrlFn?: DiscoverResolveUrlFn,
): boolean => {
  return findAsset(content, url, resolveUrlFn) !== undefined
}

export const getTypechoPage = (
  url: string,
  content: string | undefined,
  resolveUrlFn?: DiscoverResolveUrlFn,
): TypechoPage | undefined => {
  const asset = findAsset(content, url, resolveUrlFn)
  const assetUrl = asset ? getAssetUrl(asset, url, resolveUrlFn) : undefined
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
    !isRootOfPage(getOrigin(assetUrl) ?? '', url)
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
  match: (url, content, headers, resolveUrlFn) => {
    if (!hasMarker(content, headers, { html: isTypechoHtml }, url, resolveUrlFn)) {
      return false
    }

    return getTypechoPage(url, content, resolveUrlFn) !== undefined
  },

  resolve: (url, content, _headers, _fetchFn, resolveUrlFn) => {
    const page = getTypechoPage(url, content, resolveUrlFn)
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
