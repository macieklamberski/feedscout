import { getOrigin, parseUrl } from 'trousse'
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

// Typecho serves theme and plugin assets under the site root, as in
// `https://example.com/blog/usr/themes/default/style.css`, so the asset names the root.
const assetUrlRegex = /^(?:https?:)?(?:\/\/[^/]+)?(?<rootPath>.*?)\/usr\/(?:themes|plugins)\//i
const indexScriptRegex = /^\/index\.php(?=\/|$)/i
// The home page and its pagination, `/page/2/`, whose own feed redirects to the posts feed.
const homePathRegex = /^(?:\/|\/page\/\d+\/?)?$/i

const assetTags = ['link', 'script']
const formats: Array<DiscoverUriHint['format']> = ['rss', 'rdf', 'atom']

const feeds = withHintLabels(typecho.feeds)

type TypechoFeedKey = Parameters<typeof feeds.getFeedSpellings>[0]

const getAssetUrl = (element: Element): string => {
  return element.attribs.href ?? element.attribs.src ?? ''
}

const findAsset = (content: string | undefined): Element | undefined => {
  return findElement(content, (element) => {
    return assetTags.includes(element.name) && assetUrlRegex.test(getAssetUrl(element))
  })
}

export const isTypechoHtml = (content: string): boolean => {
  return findAsset(content) !== undefined
}

export const getTypechoPage = (
  url: string,
  content: string | undefined,
): TypechoPage | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  const asset = findAsset(content)
  const assetUrl = asset ? parseUrl(getAssetUrl(asset), parsedUrl) : undefined
  const rootPath = assetUrl?.pathname.match(assetUrlRegex)?.groups?.rootPath

  if (!content || !assetUrl || rootPath === undefined) {
    return
  }

  const { origin, pathname } = parsedUrl
  // A site can load its theme from a second domain of its own, and the generator tag still names
  // the page as Typecho.
  const rootOrigin = hasMetaContent(content, 'generator', 'Typecho') ? origin : assetUrl.origin

  if (!isRootOfPage(`${rootOrigin}${rootPath}`, url)) {
    return
  }

  const siteUrl = `${origin}${rootPath}`
  // A site without URL rewriting routes every page through `/index.php`.
  const path = pathname.slice(rootPath.length).replace(indexScriptRegex, '')

  if (homePathRegex.test(path)) {
    return { kind: 'home', siteUrl }
  }

  return { kind: 'page', siteUrl, path }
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
    if (!hasMarker(content, headers, { html: isTypechoHtml })) {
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
