import { getOrigin, parseUrl, resolveUrl } from 'trousse'
import { typecho } from 'urlatlas'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { type PlatformFeedOptions, withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import {
  type Element,
  findElement,
  hasMarker,
  hasMetaContent,
  isRootOfPage,
} from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: page, posts.
// Handler needed for: comments.

export type TypechoPage =
  | { kind: 'home'; siteUrl: string }
  | { kind: 'page'; siteUrl: string; path: string }

const assetTags = ['link', 'script']
const formats: Array<DiscoverUriHint['format']> = ['rss', 'rdf', 'atom']

const feeds = withHintLabels(typecho.feeds)

type TypechoFeedKey = Parameters<typeof feeds.getFeedSpellings>[0]

const getAssetUrl = (element: Element, url: string | undefined): string | undefined => {
  return resolveUrl(element.attribs.href ?? element.attribs.src ?? '', url)
}

const isAssetUrl = (assetUrl: string | undefined): boolean => {
  return typecho.pages.readUrl(assetUrl ?? '', { isAnyHost: true })?.key === 'asset'
}

// Typecho serves theme and plugin assets under the site root, as in
// `https://example.com/blog/usr/themes/default/style.css`, so the asset names the root.
const findAsset = (content: string | undefined, url: string | undefined): Element | undefined => {
  return findElement(content, (element) => {
    return assetTags.includes(element.name) && isAssetUrl(getAssetUrl(element, url))
  })
}

export const isTypechoHtml = (content: string, url?: string): boolean => {
  return findAsset(content, url) !== undefined
}

export const getTypechoPage = (
  url: string,
  content: string | undefined,
): TypechoPage | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  const asset = findAsset(content, url)
  const assetUrl = asset ? parseUrl(getAssetUrl(asset, url)) : undefined
  const assetMatch = assetUrl
    ? typecho.pages.readUrl(assetUrl.href, { isAnyHost: true })
    : undefined

  if (!content || !assetUrl || assetMatch?.key !== 'asset') {
    return
  }

  const rawBase = assetMatch.rawValues?.base
  const base = Array.isArray(rawBase) ? rawBase : []
  const rootPath = base.map((segment) => `/${segment}`).join('')
  const { origin } = parsedUrl
  // A site can load its theme from a second domain of its own, and the generator tag still names
  // the page as Typecho.
  const rootOrigin = hasMetaContent(content, 'generator', 'Typecho') ? origin : assetUrl.origin

  if (!isRootOfPage(`${rootOrigin}${rootPath}`, url)) {
    return
  }

  const siteUrl = `${origin}${rootPath}`
  // A site without URL rewriting routes every page through `/index.php`, and the home page's
  // pagination, `/page/2/`, redirects its own feed to the posts feed.
  const page = typecho.pages.readUrl(url, { isAnyHost: true, base })

  if (page?.key !== 'page') {
    return { kind: 'home', siteUrl }
  }

  const { directory, path } = page.rawValues ?? {}

  if (Array.isArray(directory)) {
    return { kind: 'page', siteUrl, path: `/${directory.join('/')}/` }
  }

  return { kind: 'page', siteUrl, path: `/${Array.isArray(path) ? path.join('/') : ''}` }
}

// The page's path, read off the site root, as values and as the page wrote them.
const getPathOptions = (page: TypechoPage): PlatformFeedOptions | undefined => {
  const origin = getOrigin(page.siteUrl)

  if (page.kind !== 'page' || !origin) {
    return
  }

  const match = typecho.pages.readUrl(`${origin}${page.path}`, { isAnyHost: true })

  if (match?.key !== 'page') {
    return
  }

  return { values: match.values, rawValues: match.rawValues }
}

const getFeedEntries = (
  siteUrl: string,
  key: TypechoFeedKey,
  options?: PlatformFeedOptions,
): Array<DiscoverUriEntry | undefined> => {
  return formats.map((format) => {
    return feeds.getFeedSpellings(key, {
      values: { ...options?.values, root: siteUrl },
      rawValues: options?.rawValues,
      format,
    })
  })
}

export const typechoHandler: PlatformHandler = {
  match: (url, content, headers) => {
    if (!hasMarker(content, headers, { html: isTypechoHtml }, url)) {
      return false
    }

    return getTypechoPage(url, content) !== undefined
  },

  resolve: (url, content) => {
    const page = getTypechoPage(url, content)

    if (!page) {
      return []
    }

    if (page.kind === 'home') {
      return [...getFeedEntries(page.siteUrl, 'posts'), ...getFeedEntries(page.siteUrl, 'comments')]
    }

    return [
      ...getFeedEntries(page.siteUrl, 'page', getPathOptions(page)),
      ...getFeedEntries(page.siteUrl, 'posts'),
      ...getFeedEntries(page.siteUrl, 'comments'),
    ]
  },
}
