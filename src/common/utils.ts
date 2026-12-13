import { DomUtils, parseDocument } from 'htmlparser2'
import {
  anyWordMatchesAnyOf,
  decodePercent,
  escapeRegex,
  isAnyOf,
  isInteger,
  isString,
  parseUrl,
  startsWithAnyOf,
  stripWww,
} from 'trousse'
import locales from '../locales.json' with { type: 'json' }
import { composeLinkResolveUrlFn } from './discover/defaults.js'
import type { DiscoverUriHint, FetchFn, ResolveUrlFn } from './types.js'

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
export type ReadLinkFn = (value: string | undefined) => string | undefined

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

const defaultLinkResolveUrlFn = composeLinkResolveUrlFn({})

// A link as a page writes it, repaired and resolved against the page URL by the caller's url hooks.
export const repairAndResolveUrl = (
  url: string,
  baseUrl: string | undefined,
  resolveUrlFn: ResolveUrlFn | undefined,
): string | undefined => {
  return (resolveUrlFn ?? defaultLinkResolveUrlFn)(url, baseUrl)
}

// The one reader a handler takes every link of its page or response through, so no link skips the
// caller's url hooks.
export const createReadLink = (
  baseUrl: string | undefined,
  resolveUrlFn: ResolveUrlFn | undefined,
): ReadLinkFn => {
  return (value) => {
    if (!value) {
      return
    }

    return repairAndResolveUrl(value, baseUrl, resolveUrlFn)
  }
}

// A reader with no page to resolve against, for a marker called without one.
export const defaultReadLink: ReadLinkFn = createReadLink(undefined, undefined)

// The reader the Platform method built for the page, or one on the page url for a direct call.
export const getReadLink = (
  url: string,
  context: { readLink?: ReadLinkFn; resolveUrlFn?: ResolveUrlFn } | undefined,
): ReadLinkFn => {
  return context?.readLink ?? createReadLink(url, context?.resolveUrlFn)
}

export const readLinkAttribute = (
  element: Element | undefined,
  name: string,
  readLink: ReadLinkFn,
): string | undefined => {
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

    return {
      ...response,
      body: await new Response(response.body).text(),
    }
  }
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

// The single-slot cache would otherwise hold the last page's DOM until another page is parsed.
export const releaseParsedPage = (): void => {
  lastParsedContent = undefined
  lastParsedPage = undefined
}

// The scheme of a template, and its query and fragment.
const templateSchemeRegex = /^[^:]*:\/\//
const templateQueryRegex = /[?#].*$/
const templatePlaceholderRegex = /\{[^}]*\}/
const edgeSlashesRegex = /^\/+|\/+$/g

// The longest fixed text of a template's host and path between its placeholders, without the
// slashes at its edges, which a trailing slash mark may drop.
const toTemplateText = (template: string): string | undefined => {
  const hostPath = template.replace(templateSchemeRegex, '').replace(templateQueryRegex, '')
  let longest = ''

  for (const text of hostPath.split(templatePlaceholderRegex)) {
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

// Whether the page text may hold a URL one of the key's rows reads, tested before a handler reads
// every link of the page. A link that escapes the fixed text, as `write&#46;css`, is missed.
export const hasRowText = (content: string | undefined, table: RowTable, key: string): boolean => {
  if (!content) {
    return false
  }

  return getRowTextRegex(table, key)?.test(content) ?? true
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

export const getJsonLd = (content: string): Array<unknown> => {
  const scripts = DomUtils.findAll((element) => {
    return element.name === 'script' && isAnyOf(element.attribs.type, 'application/ld+json')
  }, getParsedPage(content).document.children)
  const blocks: Array<unknown> = []

  for (const script of scripts) {
    try {
      blocks.push(JSON.parse(DomUtils.textContent(script)))
    } catch {}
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
const trailingSlashRegex = /\/$/

// A URL used as a marker names the site only on the page's own host and under a root that holds
// the page.
export const isRootOfPage = (rootUrl: string, url: string): boolean => {
  const parsedRootUrl = parseUrl(rootUrl)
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
): string | undefined => {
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
  resolveUrlFn?: ResolveUrlFn,
): T | undefined => {
  for (const [textUrl] of content?.matchAll(textUrlRegex) ?? []) {
    const url = repairAndResolveUrl(textUrl, undefined, resolveUrlFn)
    const value = url ? read(url) : undefined

    if (value !== undefined) {
      return value
    }
  }
}

export const matchesAnyOfLinkSelectors = (
  rel: string,
  type: string | undefined,
  selectors: Array<{ rel: string; types?: Array<string> }>,
): boolean => {
  return selectors.some((selector) => {
    if (!anyWordMatchesAnyOf(rel, [selector.rel])) {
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
