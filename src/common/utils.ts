import { DomUtils, parseDocument } from 'htmlparser2'
import {
  anyWordMatchesAnyOf,
  type ComposedUrlHooks,
  composeUrlHooks,
  decodePercent,
  escapeRegex,
  getOrigin,
  includesAnyOf,
  isAnyOf,
  isInteger,
  isString,
  parseJson,
  parseResolvedUrl,
  parseUrl,
  type ResolvedUrl,
  startsWithAnyOf,
  stripWww,
  t,
  trimString,
} from 'trousse'
import locales from '../locales.json' with { type: 'json' }
import type { DiscoverUriHint, FetchFn, LinkSelector, ResolveUrlFn } from './types.js'

export type Element = NonNullable<ReturnType<typeof DomUtils.findOne>>

type ParsedPage = {
  document: ReturnType<typeof parseDocument>
  metas: Array<Element>
}

export type PageMarkers = {
  html?: (content: string, readLink: ReadLinkFn) => boolean
  headers?: (headers: Headers) => boolean
}

// A link the page or a response writes, read against one base through the caller's url hooks.
export type ReadLinkFn = {
  (value: string | undefined): ResolvedUrl | undefined
  baseUrl?: string // The url relative links resolve against
  pageUrl?: ResolvedUrl // The url of the page itself, as the caller's resolveUrlFn reads it
  hasBase?: boolean // Whether baseUrl is the page's <base href>, which the caller's hooks accepted
}

// The rows of a urlatlas table, of which a precheck reads the templates.
type RowTable = {
  rows: ReadonlyArray<{ key: string; main: string; aliases?: Array<string> | undefined }>
}

type ProcessConcurrentlyOptions = {
  concurrency: number
  shouldStop?: () => boolean
}

export const digitsRegex = /^\d+$/
export const alphanumericOrHyphenRegex = /^[A-Za-z0-9-]+$/
export const hexOrHyphenRegex = /^[0-9a-f-]+$/i
export const wordRegex = /^\w+$/
export const wordOrHyphenRegex = /^[\w-]+$/
export const letterThenWordOrHyphenRegex = /^[a-zA-Z][\w-]*$/
// A format extension after a value that cannot hold a dot, as `.rss` or `.html`.
export const formatSuffixRegex = /\.[a-z]+$/i
const baseTagRegex = /<base[\s/>]/i

export const defaultHooks = composeUrlHooks()

// The resolve step for a link as a page writes it. The resolveUrlFn a caller's hooks give repairs
// the link itself, and one a direct call passes can answer with a path it left relative.
const getLinkResolveUrlFn = (
  resolveUrlFn: ResolveUrlFn | undefined,
): ComposedUrlHooks['resolveUrl'] => {
  if (!resolveUrlFn) {
    return defaultHooks.resolveUrl
  }

  return composeUrlHooks({ resolveUrlFn }).unrepaired.resolveUrl
}

// The one reader a handler takes every link of its page or response through, so no link skips the
// caller's url hooks.
export const createReadLink = (
  baseUrl: string | undefined,
  resolveUrlFn: ResolveUrlFn | undefined,
): ReadLinkFn => {
  const resolveLink = getLinkResolveUrlFn(resolveUrlFn)
  const readLink: ReadLinkFn = (value) => {
    return resolveLink(value, baseUrl)
  }

  readLink.baseUrl = baseUrl

  return readLink
}

// A reader with no page to resolve against, for a marker called without one.
export const defaultReadLink: ReadLinkFn = createReadLink(undefined, undefined)

// The url a page's relative links resolve against. A <base href> the caller's hooks refuse counts
// as no base, as in a browser.
export const resolveBaseHref = (
  baseHref: string | undefined,
  pageUrl: string | undefined,
  resolveUrlFn: ResolveUrlFn | undefined,
): string | undefined => {
  if (!baseHref) {
    return pageUrl
  }

  return getLinkResolveUrlFn(resolveUrlFn)(baseHref, pageUrl) ?? pageUrl
}

// A page's first <base> with an href, the one its relative links resolve against. An empty href
// names the page itself, and a later <base> never counts.
// See: https://html.spec.whatwg.org/multipage/urls-and-fetching.html#document-base-url.
export const findBaseElement = (content: string | undefined): Element | undefined => {
  return findElement(content, (element) => {
    return element.name === 'base' && element.attribs.href !== undefined
  })
}

// A page's first <base href> through the reader. An empty href names the page itself, and a base
// the hooks refuse counts as no base, as in a browser.
const readPageBaseHref = (
  content: string | undefined,
  readLink: ReadLinkFn,
): string | undefined => {
  if (!content || !baseTagRegex.test(content)) {
    return
  }

  const href = findBaseElement(content)?.attribs.href

  if (href === undefined) {
    return
  }

  const trimmed = trimString(href)

  if (!trimmed) {
    return readLink.pageUrl ?? readLink.baseUrl
  }

  return readLink(trimmed)
}

// Whether the page's first <base> has an empty href, which names the page itself.
export const hasEmptyBaseHref = (content: string | undefined): boolean => {
  const href = findBaseElement(content)?.attribs.href

  return href !== undefined && !trimString(href)
}

// The page's <base href> the reader accepted, or undefined when it resolves against the page url.
// A reader built without the page records no flag, so the page's markup decides.
export const readBaseUrl = (
  readLink: ReadLinkFn,
  content: string | undefined,
): string | undefined => {
  if (readLink.hasBase === undefined) {
    return readPageBaseHref(content, readLink)
  }

  if (readLink.hasBase) {
    return readLink.baseUrl
  }
}

// A page's reader, on its <base href> when it has one. The page url can be one the server answered
// with, so a caller whose resolveUrlFn also repairs passes the resolve without the repair for it.
export const createPageReadLink = (
  pageUrl: string,
  content: string | undefined,
  resolveUrlFn: ResolveUrlFn | undefined,
  resolvePageUrlFn: ResolveUrlFn | undefined = resolveUrlFn,
): ReadLinkFn => {
  const baseUrl = readPageBaseHref(content, createReadLink(pageUrl, resolveUrlFn))
  const readLink = createReadLink(baseUrl ?? pageUrl, resolveUrlFn)

  const pageHooks = composeUrlHooks({ resolveUrlFn: resolvePageUrlFn })

  // A page url the resolveUrlFn refuses is still the page the links are on.
  readLink.pageUrl =
    pageHooks.unrepaired.resolveUrl(pageUrl) ?? defaultHooks.unrepaired.resolveUrl(pageUrl)
  readLink.hasBase = baseUrl !== undefined

  return readLink
}

// The reader last made for a direct call, so the markers a caller runs on one page share its reads.
let lastReadLink:
  | {
      url: string
      content: string | undefined
      resolveUrlFn: ResolveUrlFn | undefined
      readLink: ReadLinkFn
    }
  | undefined

// The reader the Platform method built for the page, or one on the page for a direct call.
export const getReadLink = (
  url: string,
  context: { content?: string; readLink?: ReadLinkFn; resolveUrlFn?: ResolveUrlFn } | undefined,
): ReadLinkFn => {
  if (context?.readLink) {
    return context.readLink
  }

  const content = context?.content
  const resolveUrlFn = context?.resolveUrlFn

  if (
    lastReadLink?.url !== url ||
    lastReadLink.content !== content ||
    lastReadLink.resolveUrlFn !== resolveUrlFn
  ) {
    const readLink = createPageReadLink(url, content, resolveUrlFn)
    lastReadLink = { url, content, resolveUrlFn, readLink }
  }

  return lastReadLink.readLink
}

// The page url the reader was built for, as the caller's resolveUrlFn reads it, so a check that
// compares a link with the page sees both rewritten alike. A <base href> moves links, not the page.
export const readPageUrl = (url: string, readLink: ReadLinkFn): ResolvedUrl | undefined => {
  return readLink.pageUrl ?? readLink(url)
}

export const readLinkAttribute = (
  element: Element | undefined,
  name: string,
  readLink: ReadLinkFn,
): ResolvedUrl | undefined => {
  return readLink(element?.attribs[name])
}

// An encoded slash belongs to its part, so the raw spelling splits before it decodes.
export const decodeSegments = (value: string): Array<string> => {
  return value.split('/').map((segment) => decodePercent(segment))
}

export const composeHint = (key: string, format?: DiscoverUriHint['format']): DiscoverUriHint => {
  const label = locales.hints[key as keyof typeof locales.hints]

  if (!format) {
    return { key, label }
  }

  return { key, label, format }
}

// A response is only acceptable when its status is in the 2xx range. A missing
// status means the body was supplied directly (no fetch), so treat it as valid.
export const isSuccessfulStatus = (status: number | undefined): boolean => {
  return status === undefined || (status >= 200 && status < 300)
}

// A fetch function may return the body as a stream. It is read to text here, so every reader after
// the fetch function works on a string.
export const withTextBody = (fetchFn: FetchFn): FetchFn => {
  return async (url, options) => {
    const response = await fetchFn(url, options)

    if (isString(response.body)) {
      return response
    }

    const { url: answeredUrl, headers, status } = response
    const body = await new Response(response.body).text()

    // The fields of a native Response are getters, which a spread leaves out.
    return { ...response, url: answeredUrl, headers, body, status }
  }
}

// A fetch function that records the url of each answer, for keepsServerSpelling.
export const withAnsweredUrls = (fetchFn: FetchFn, answeredUrls: Array<string>): FetchFn => {
  return async (url, options) => {
    const response = await fetchFn(url, options)
    const answeredUrl = defaultHooks.unrepaired.resolveUrl(response.url, url)

    if (answeredUrl) {
      answeredUrls.push(answeredUrl)
    }

    return response
  }
}

// Whether a url is built on an address a server answered with, whose spelling the repair would
// change. A url from a handler, an enricher or a resolveSiteUrlFn can be one, or a link as read,
// which still needs the repair.
export const keepsServerSpelling = (
  url: string | undefined,
  answeredUrls: Array<string>,
  hooks: ComposedUrlHooks,
): boolean => {
  const origin = getOrigin(url)

  return answeredUrls.some((answeredUrl) => {
    return (
      origin !== undefined &&
      origin === getOrigin(answeredUrl) &&
      hooks.repairUrl(answeredUrl) !== answeredUrl
    )
  })
}

// A fetch function that runs the caller's hooks on the url of each request and of its answer. One
// they refuse is never requested, and a redirect to one counts as a failed fetch.
export const withUrlHooks = (
  fetchFn: FetchFn,
  hooks: ComposedUrlHooks,
  answeredUrls: Array<string>,
): FetchFn => {
  return async (url, options) => {
    const requestHooks = keepsServerSpelling(url, answeredUrls, hooks) ? hooks.unrepaired : hooks
    const requestUrl = requestHooks.resolveUrl(url)

    if (!requestUrl) {
      throw createRefusedUrlError(url)
    }

    const response = await fetchFn(requestUrl, options)
    const { url: answeredUrl, headers, body, status } = response
    // A cached or constructed Response has an empty url.
    const responseUrl = defaultHooks.unrepaired.resolveUrl(answeredUrl || requestUrl, requestUrl)

    // The caller's resolver decides whether the url is allowed, never how the server spells it.
    if (!responseUrl || !hooks.unrepaired.resolveUrl(responseUrl)) {
      throw createRefusedUrlError(answeredUrl)
    }

    // The four fields of a native Response are getters, which a spread leaves out.
    return { ...response, url: responseUrl, headers, body, status }
  }
}

export const createRefusedUrlError = (url: string): Error => {
  return new Error(t(locales.errors.refusedUrl, { url }))
}

// Coerce to a positive integer, falling back when missing or invalid (NaN, < 1, non-integer).
export const toPositiveInteger = (value: number | undefined, fallback: number): number => {
  return isInteger(value) && value >= 1 ? value : fallback
}

export const normalizeMimeType = (type: string): string => {
  return type.split(';')[0].trim().toLowerCase()
}

export const isOfAllowedMimeType = (
  type: string | undefined,
  allowedTypes: Array<string>,
): boolean => {
  if (allowedTypes.length === 0) {
    return true
  }

  if (!type) {
    return false
  }

  return isAnyOf(type, allowedTypes, normalizeMimeType)
}

let lastParsedContent: string | undefined
let lastParsedPage: ParsedPage | undefined

// Every platform handler reads the same page, so the last page is parsed once. Meta tags are
// collected up front because the content-matched handlers each look one up on every page.
const getParsedPage = (content: string): ParsedPage => {
  if (content === lastParsedContent && lastParsedPage) {
    return lastParsedPage
  }

  const document = parseDocument(content)

  lastParsedContent = content
  lastParsedPage = {
    document,
    metas: DomUtils.getElementsByTagName('meta', document),
  }

  return lastParsedPage
}

// The page caches would otherwise hold the last page's DOM, reader and links until another page
// is read.
export const releaseParsedPage = (): void => {
  lastParsedContent = undefined
  lastParsedPage = undefined
  lastReadLink = undefined
  pageLinkTexts = new WeakMap()
}

// The scheme of a template, and its query and fragment.
const templateSchemeRegex = /^[^:]*:\/\//
const templateQueryRegex = /[?#].*$/
const templatePlaceholderRegex = /\{[^}]*\}/
// A template's host: the text before its first slash or `{/…}` placeholder.
const templateHostRegex = /^[^/{]*(?:\{[^/}][^}]*\}[^/{]*)*/
const edgeSlashesRegex = /^\/+|\/+$/g

// The longest fixed text of a template's host or path between its placeholders, without the
// slashes at its edges, which a trailing slash mark may drop. A link may write a port or a
// trailing dot between the host and the path.
const toTemplateText = (template: string): string | undefined => {
  const hostPath = template.replace(templateSchemeRegex, '').replace(templateQueryRegex, '')
  const host = templateHostRegex.exec(hostPath)?.[0] ?? ''
  const path = hostPath.slice(host.length)
  const texts = [...host.split(templatePlaceholderRegex), ...path.split(templatePlaceholderRegex)]
  let longest = ''

  for (const text of texts) {
    const trimmed = text.replace(edgeSlashesRegex, '')

    if (trimmed.length > longest.length) {
      longest = trimmed
    }
  }

  if (!longest || longest.includes('%')) {
    return
  }

  return longest
}

// A slash of the text as a run of slashes or backslashes, which a URL parser reads as one path
// separator under the slash run mark.
const toTextSource = (text: string): string => {
  return text
    .split('/')
    .map((part) => escapeRegex(part))
    .join('[/\\\\]+')
}

const rowTextRegexes = new WeakMap<RowTable, Record<string, RegExp | undefined>>()

// The fixed text of every template of the key's rows, in any letter case. None where a
// template writes no fixed text, so any page may hold a URL it reads.
const getRowTextRegex = (table: RowTable, key: string): RegExp | undefined => {
  let regexes = rowTextRegexes.get(table)

  if (!regexes) {
    regexes = {}
    rowTextRegexes.set(table, regexes)
  }

  if (Object.hasOwn(regexes, key)) {
    return regexes[key]
  }

  const templates = table.rows
    .filter((row) => row.key === key)
    .flatMap((row) => [row.main, ...(row.aliases ?? [])])
  const texts = templates.map(toTemplateText)
  const regex = texts.every(isString)
    ? new RegExp(texts.map(toTextSource).join('|'), 'i')
    : undefined

  regexes[key] = regex

  return regex
}

// The page's href and src values as the reader returns them and a URL parser spells them, the last
// page each reader read. A value holding a percent escape is also kept decoded, as a table read
// decodes it.
let pageLinkTexts = new WeakMap<ReadLinkFn, { content: string; text: string }>()
const linkAttributes = ['href', 'src']

const getPageLinkText = (content: string, readLink: ReadLinkFn): string => {
  const cached = pageLinkTexts.get(readLink)

  if (cached?.content === content) {
    return cached.text
  }

  const links: Array<string> = []
  const elements = DomUtils.findAll(() => true, getParsedPage(content).document.children)

  for (const element of elements) {
    for (const attribute of linkAttributes) {
      const value = readLinkAttribute(element, attribute, readLink)

      if (!value) {
        continue
      }

      const link = parseResolvedUrl(value)?.href ?? value

      links.push(link)

      if (link.includes('%')) {
        links.push(decodePercent(link))
      }
    }
  }

  const text = links.join('\n')
  pageLinkTexts.set(readLink, { content, text })

  return text
}

// Whether a link of the page, read through the caller's hooks, may be one the key's rows read,
// tested before a handler reads every link of the page through a table.
export const hasRowText = (
  content: string | undefined,
  readLink: ReadLinkFn,
  table: RowTable,
  key: string,
): boolean => {
  if (!content) {
    return false
  }

  const regex = getRowTextRegex(table, key)

  if (!regex) {
    return true
  }

  return regex.test(getPageLinkText(content, readLink))
}

export const findElement = (
  content: string | undefined,
  test: (element: Element) => boolean,
): Element | undefined => {
  if (!content) {
    return
  }

  return DomUtils.findOne(test, getParsedPage(content).document.children) ?? undefined
}

export const findElements = (
  content: string,
  test: (element: Element) => boolean,
): Array<Element> => {
  return DomUtils.findAll(test, getParsedPage(content).document.children)
}

export const findDescendant = (
  element: Element,
  test: (descendant: Element) => boolean,
): Element | undefined => {
  return DomUtils.findOne(test, element.children) ?? undefined
}

export const hasElementWithId = (content: string, id: string): boolean => {
  return DomUtils.getElementById(id, getParsedPage(content).document.children) !== null
}

// Takes any node so a test can check `element.parent`, which may be the document.
export const hasClass = (
  node: Element | Element['parent'] | undefined,
  className: string,
): boolean => {
  if (!node || !('attribs' in node)) {
    return false
  }

  return anyWordMatchesAnyOf(node.attribs.class ?? '', [className])
}

export const getScriptText = (content: string, id: string): string | undefined => {
  const script = findElement(content, (element) => {
    return element.name === 'script' && element.attribs.id === id
  })

  if (!script) {
    return
  }

  return DomUtils.textContent(script)
}

// The url of the page's first script whose src, read through the caller's hooks, matches.
export const findScriptUrl = (
  content: string | undefined,
  readLink: ReadLinkFn,
  isMatch: (scriptUrl: ResolvedUrl) => boolean,
): ResolvedUrl | undefined => {
  const script = findElement(content, (element) => {
    if (element.name !== 'script') {
      return false
    }

    const scriptUrl = readLinkAttribute(element, 'src', readLink)

    return scriptUrl !== undefined && isMatch(scriptUrl)
  })

  return readLinkAttribute(script, 'src', readLink)
}

export const getJsonLd = (content: string): Array<unknown> => {
  const scripts = findElements(content, (element) => {
    return element.name === 'script' && isAnyOf(element.attribs.type, 'application/ld+json')
  })
  const blocks: Array<unknown> = []

  for (const script of scripts) {
    const block = parseJson(DomUtils.textContent(script))

    if (block !== undefined) {
      blocks.push(block)
    }
  }

  return blocks
}

const isMetaWithKey = (element: Element, key: string): boolean => {
  const { name, property } = element.attribs

  if (element.attribs.content === undefined) {
    return false
  }

  return isAnyOf(name, key) || isAnyOf(property, key)
}

// Check if HTML contains a meta tag matching a name or property attribute with the given
// content value (case-insensitive prefix match).
export const hasMetaContent = (content: string, name: string, value: string): boolean => {
  return getParsedPage(content).metas.some((meta) => {
    return isMetaWithKey(meta, name) && startsWithAnyOf(meta.attribs.content, value)
  })
}

// Fetch joins every Set-Cookie header into one comma-separated value.
const cookieNameRegex = /(?:^|,)\s*([^=;,\s]+)=/g

export const getCookieNames = (headers: Headers): Array<string> => {
  const cookies = headers.get('set-cookie') ?? ''

  return Array.from(cookies.matchAll(cookieNameRegex), (match) => match[1])
}

// A script takes path info, as in `/app.php/help/faq`, and a rewritten page is an HTML file.
const scriptSegmentRegex = /\/[^/]*\.(?:php(?:\/.*)?|html?)$/i
export const trailingSlashRegex = /\/$/

// A URL used as a marker names the site only on the page's own host and under a root that holds
// the page.
export const isRootOfPage = (rootUrl: string, url: string): boolean => {
  // biome-ignore lint/plugin/noUrlHookBypass: The root url is an origin or a link the caller read through the url hooks.
  const parsedRootUrl = parseUrl(rootUrl)
  // biome-ignore lint/plugin/noUrlHookBypass: The url is a page url read through the url hooks, typed as a plain string.
  const parsedUrl = parseUrl(url)

  if (!parsedRootUrl || !parsedUrl) {
    return false
  }

  if (stripWww(parsedRootUrl.hostname) !== stripWww(parsedUrl.hostname)) {
    return false
  }

  const rootPath = parsedRootUrl.pathname.replace(trailingSlashRegex, '')

  return `${parsedUrl.pathname}/`.startsWith(`${rootPath}/`)
}

export const getScriptDirectory = (pathname: string): string => {
  return pathname.replace(scriptSegmentRegex, '').replace(trailingSlashRegex, '')
}

export const hasAnyMeta = (content: string, markers: Array<[string, string]>): boolean => {
  return markers.some(([name, value]) => hasMetaContent(content, name, value))
}

// Whether the page carries a platform's marker in its markup or its response headers.
export const hasMarker = (
  content: string | undefined,
  headers: Headers | undefined,
  markers: PageMarkers,
  readLink: ReadLinkFn = defaultReadLink,
): boolean => {
  if (content && markers.html?.(content, readLink)) {
    return true
  }

  if (headers && markers.headers?.(headers)) {
    return true
  }

  return false
}

// Read the content value of the first meta tag with the given name or property attribute.
export const getMetaContent = (content: string, name: string): string | undefined => {
  return getParsedPage(content).metas.find((meta) => isMetaWithKey(meta, name))?.attribs.content
}

export const getMetaLink = (
  content: string,
  name: string,
  readLink: ReadLinkFn,
): ResolvedUrl | undefined => {
  return readLink(getMetaContent(content, name))
}

// An http or https URL printed in raw text, as in an attribute, a script or a JSON value. It ends
// at whitespace, a quote, an angle bracket or a backslash.
const textUrlRegex = /https?:\/\/[^\s"'<>\\]+/gi

// The first value the read returns for a URL in the text, such as a feed id read through a
// platform's feed table.
export const findTextUrlValue = <T>(
  content: string | undefined,
  read: (url: string) => T | undefined,
  readLink: ReadLinkFn = defaultReadLink,
): T | undefined => {
  for (const [textUrl] of content?.matchAll(textUrlRegex) ?? []) {
    const url = readLink(textUrl)
    const value = url ? read(url) : undefined

    if (value !== undefined) {
      return value
    }
  }
}

export const matchesAnyOfLinkSelectors = (
  rel: string,
  type: string | undefined,
  selectors: Array<LinkSelector>,
  uri?: string,
): boolean => {
  return selectors.some((selector) => {
    if (!anyWordMatchesAnyOf(rel, [selector.rel])) {
      return false
    }

    if (includesAnyOf(uri, selector.ignoredUris ?? [])) {
      return false
    }

    if (!selector.types) {
      return true
    }

    return isOfAllowedMimeType(type, selector.types)
  })
}

export const processConcurrently = async <T>(
  items: Array<T>,
  processFn: (item: T, index: number) => Promise<void>,
  options: ProcessConcurrentlyOptions,
): Promise<void> => {
  let index = 0

  const runWorker = async (): Promise<void> => {
    while (index < items.length && !options.shouldStop?.()) {
      const itemIndex = index++

      // processFn reports its own errors, so one failure does not stop the others.
      try {
        await processFn(items[itemIndex], itemIndex)
      } catch {}
    }
  }

  // A concurrency below 1 or NaN yields no workers, so nothing runs.
  const workerCount = Math.min(options.concurrency, items.length)

  await Promise.all(Array.from({ length: workerCount }, runWorker))
}
