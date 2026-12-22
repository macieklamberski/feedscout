import { Parser } from 'htmlparser2'
import {
  getPathSegments,
  getRegistrableDomain,
  getWwwPair,
  isAnyOf,
  isIpAddress,
  isNonEmptyString,
  isPresent,
  isString,
  parseHttpUrl,
  parseResolvedUrl,
  parseUrl,
} from 'trousse'
import { composeHelperHooks } from '../../discover/defaults.js'
import { resolveCallerUrl } from '../../discover/utils.js'
import type {
  ComposedDiscoverHooks,
  MatchUrlFn,
  RepairUrlFn,
  ResolveUrlFn,
  UriEntry,
} from '../../types.js'
import { createPageReadLink } from '../../utils.js'

type ResolveUriFn = (uri: string) => string | undefined

const resolveUri = (
  uri: string,
  base: string,
  origin: string,
  pathname: string,
): string | undefined => {
  if (uri.startsWith('/')) {
    return `${origin}${uri}`
  }

  if (uri.startsWith('?')) {
    return `${origin}${pathname}${uri}`
  }

  // biome-ignore lint/plugin/noUrlHookBypass: A guessed url is built from a configured path on the page url.
  return parseUrl(uri, base)?.href
}

// An entry that does not resolve is skipped, and so is each alternative of one.
const resolveEntries = (uris: Array<UriEntry>, resolve: ResolveUriFn): Array<UriEntry> => {
  const entries: Array<UriEntry> = []

  for (const uri of uris) {
    if (isString(uri)) {
      const resolved = resolve(uri)

      if (resolved) {
        entries.push(resolved)
      }

      continue
    }

    const alternatives = uri.map((alternative) => resolve(alternative)).filter(isPresent)

    if (uri.length === 0 || alternatives.length > 0) {
      entries.push(alternatives)
    }
  }

  return entries
}

export const generateUrlCombinations = (
  baseUrls: Array<string>,
  uris: Array<UriEntry>,
): Array<UriEntry> => {
  return baseUrls.flatMap((base) => {
    // biome-ignore lint/plugin/noUrlHookBypass: The base is the caller's page url, or a section base built from it.
    const parsed = parseUrl(base)

    if (!parsed) {
      return []
    }

    const { origin, pathname } = parsed

    return resolveEntries(uris, (uri) => resolveUri(uri, base, origin, pathname))
  })
}

// Unlike resolveUri, a leading slash anchors at the base's directory instead of the origin:
// /feed.xml + https://example.com/blog/ → https://example.com/blog/feed.xml.
const resolvePathUri = (uri: string, base: string): string | undefined => {
  if (uri.startsWith('/')) {
    // biome-ignore lint/plugin/noUrlHookBypass: A guessed url is built from a configured path on the page url.
    return parseUrl(uri.slice(1), base)?.href
  }

  // biome-ignore lint/plugin/noUrlHookBypass: A guessed url is built from a configured path on the page url.
  return parseUrl(uri, base)?.href
}

// Resolves every URI against each base's directory: query URIs append to the directory
// (?feed=rss → /blog/?feed=rss) and array alternatives stay paired, same as at origin level.
export const generatePathUrlCombinations = (
  pathBases: Array<string>,
  uris: Array<UriEntry>,
): Array<UriEntry> => {
  return pathBases.flatMap((base) => {
    const normalizedBase = base.endsWith('/') ? base : `${base}/`

    return resolveEntries(uris, (uri) => resolvePathUri(uri, normalizedBase))
  })
}

// Returns the directory prefixes of the URL's pathname as absolute URLs, shallowest first,
// excluding the root, capped at maxDepth segments from the root.
export const getAncestorPathBases = (baseUrl: string, maxDepth: number): Array<string> => {
  // biome-ignore lint/plugin/noUrlHookBypass: The base url is the caller's page url.
  const url = parseUrl(baseUrl)

  if (!url) {
    return []
  }

  // The first split element is always empty (pathname starts with /) and the last is either empty
  // (directory URL) or the filename, so both are dropped. The filter collapses double slashes.
  const segments = url.pathname
    .split('/')
    .slice(1, -1)
    .filter((segment) => segment)
  const bases: Array<string> = []
  let base = `${url.origin}/`

  for (const segment of segments.slice(0, maxDepth)) {
    base += `${segment}/`
    bases.push(base)
  }

  return bases
}

const getOnlySegment = (url: URL): string | undefined => {
  const segments = getPathSegments(url)

  if (segments.length !== 1) {
    return
  }

  return segments[0]
}

// The url matchUrlFn gives, or the url itself when the answer is a key and no url, such as one
// without a scheme. A blank answer names nothing.
const readMatchedUrl = (url: URL, hooks: ComposedDiscoverHooks): URL | undefined => {
  const matchedUrl = hooks.answer.matchUrl(url.href)

  if (!isNonEmptyString(matchedUrl)) {
    return
  }

  return parseHttpUrl(matchedUrl) ?? url
}

// Scans page HTML for same-origin anchors whose path is a single section segment (e.g. /blog)
// and returns them as path bases for probing, preserving the segment's original casing. Links
// that differ only in case count once, under the first spelling.
export const readSectionBaseUrls = (
  content: string,
  baseUrl: string,
  sectionNames: Array<string>,
  hooks: ComposedDiscoverHooks,
): Array<string> => {
  // A link is on the page's origin as matchUrlFn gives both, and the bases stay on the origin the
  // page was fetched under.
  const page = parseResolvedUrl(hooks.answer.resolveUrl(baseUrl))
  const matchedPage = page && readMatchedUrl(page, hooks)

  if (!page || !matchedPage) {
    return []
  }

  // Anchors resolve against the page's <base href>, as in a browser.
  const readLink = createPageReadLink(baseUrl, content, hooks.link.resolveUrl)
  const bases = new Map<string, string>()
  const parser = new Parser(
    {
      onopentag: (name, attributes) => {
        if (name !== 'a' || !attributes.href) {
          return
        }

        const link = parseResolvedUrl(readLink(attributes.href))
        const matchedLink = link && readMatchedUrl(link, hooks)

        if (!link || matchedLink?.origin !== matchedPage.origin) {
          return
        }

        const matchedSegment = getOnlySegment(matchedLink)
        const key = matchedSegment?.toLowerCase()

        if (!key || !sectionNames.includes(key) || bases.has(key)) {
          return
        }

        const linkSegment = getOnlySegment(link)

        if (linkSegment && isAnyOf(linkSegment, key)) {
          bases.set(key, `${page.origin}/${linkSegment}/`)
          return
        }

        // Only a link wrapped on another origin takes the path matchUrlFn gives: a path on the
        // page's own origin that matchUrlFn rewrote, such as `/en/news`, is not a section.
        if (link.origin !== page.origin) {
          bases.set(key, `${page.origin}/${matchedSegment}/`)
        }
      },
    },
    { decodeEntities: true },
  )

  parser.write(content)
  parser.end()

  return [...bases.values()]
}

export const extractSectionBaseUrls = (
  content: string,
  baseUrl: string,
  sectionNames: Array<string>,
  resolveUrlFn?: ResolveUrlFn,
  repairUrlFn?: RepairUrlFn,
  matchUrlFn?: MatchUrlFn,
): Array<string> => {
  const hooks = composeHelperHooks({ repairUrlFn, resolveUrlFn, matchUrlFn })
  const pageUrl = resolveCallerUrl(baseUrl, hooks)

  if (!pageUrl) {
    return []
  }

  return readSectionBaseUrls(content, pageUrl, sectionNames, hooks)
}

export const getWwwCounterpart = (baseUrl: string): string => {
  // biome-ignore lint/plugin/noBareNewUrl: A malformed url throws to the caller.
  const url = new URL(baseUrl)
  const port = url.port ? `:${url.port}` : ''
  // A host with no www. form, such as `www.com`, an IP address or `localhost`, is its own
  // counterpart.
  const [bare, wwwForm = bare] = getWwwPair(url.hostname)
  const hostname = url.hostname.startsWith('www.') ? bare : wwwForm

  return `${url.protocol}//${hostname}${port}`
}

export const getSubdomainVariants = (baseUrl: string, prefixes: Array<string>): Array<string> => {
  // biome-ignore lint/plugin/noUrlHookBypass: The base url is the caller's page url.
  const url = parseUrl(baseUrl)

  if (!url) {
    return []
  }

  const hostname = url.hostname

  // Handle edge cases: localhost, IPs
  if (hostname === 'localhost' || isIpAddress(hostname)) {
    return []
  }

  const hostnameParts = hostname.split('.')

  // Need at least 2 parts for a domain
  if (hostnameParts.length < 2) {
    return []
  }

  const rootDomain = getRegistrableDomain(url) ?? hostname
  const protocol = url.protocol
  const port = url.port ? `:${url.port}` : ''

  return prefixes.map((prefix) => {
    const hostname = prefix ? `${prefix}.${rootDomain}` : rootDomain
    return `${protocol}//${hostname}${port}`
  })
}
