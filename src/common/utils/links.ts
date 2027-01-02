import { type ComposedUrlHooks, composeUrlHooks, type ResolvedUrl, trimString } from 'trousse'
import type { EnricherContext, FetchFnResponse, ResolveUrlFn } from '../types.js'
import { type Element, findElement, getMetaContent } from './pages.js'

// A link the page or a response writes, read against one base through the caller's url hooks.
export type ReadLinkFn = {
  (value: string | undefined): ResolvedUrl | undefined
  baseUrl?: string // The url relative links resolve against
  pageUrl?: ResolvedUrl // The url of the page itself, as the caller's resolveUrlFn reads it
  hasBase?: boolean // Whether baseUrl is the page's <base href>, which the caller's hooks accepted
}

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

// The cache would otherwise hold the last page's reader and content until another page is read.
export const releaseReadLink = (): void => {
  lastReadLink = undefined
}

// The page url the reader was built for, as the caller's resolveUrlFn reads it, so a check that
// compares a link with the page sees both rewritten alike. A <base href> moves links, not the page.
export const readPageUrl = (url: string, readLink: ReadLinkFn): ResolvedUrl | undefined => {
  return readLink.pageUrl ?? readLink(url)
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

// A link a fetched page or API response names belongs to that response, so a relative one
// resolves against the URL the response came from, through the caller's url hooks.
export const getResponseReadLink = (
  response: FetchFnResponse,
  context: Pick<EnricherContext, 'resolveUrlFn'>,
): ReadLinkFn => {
  return createReadLink(response.url, context.resolveUrlFn)
}
