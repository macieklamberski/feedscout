import { DomUtils } from 'htmlparser2'
import { decodePercent, escapeRegex, isString, parseResolvedUrl, parseUrl, stripWww } from 'trousse'
import { trailingSlashRegex } from '../constants.js'
import { defaultReadLink, type ReadLinkFn } from './links.js'
import { getParsedPage, readLinkAttribute } from './pages.js'

export type PageMarkers = {
  html?: (content: string, readLink: ReadLinkFn) => boolean
  headers?: (headers: Headers) => boolean
}

// The rows of a urlatlas table, of which a precheck reads the templates.
type RowTable = {
  rows: ReadonlyArray<{ key: string; main: string; aliases?: Array<string> | undefined }>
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

// The cache would otherwise hold the last page's links until another page is read.
export const releasePageLinkTexts = (): void => {
  pageLinkTexts = new WeakMap()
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

// Fetch joins every Set-Cookie header into one comma-separated value.
const cookieNameRegex = /(?:^|,)\s*([^=;,\s]+)=/g

export const getCookieNames = (headers: Headers): Array<string> => {
  const cookies = headers.get('set-cookie') ?? ''

  return Array.from(cookies.matchAll(cookieNameRegex), (match) => match[1])
}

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
