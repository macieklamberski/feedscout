import type { Atom } from 'feedsmith'
import {
  type ComposedUrlHooks,
  callQuietly,
  coerceArray,
  createAcceptHeader,
  genericHtmlMimeTypes,
  getKeptUrl,
  htmlMimeTypes,
  isAnyOf,
  isObject,
  isPresent,
  isRelation,
  isString,
  isThenable,
  type NormalizeOptions,
  parseUrl,
} from 'trousse'
import { defaultPlatforms } from 'urlatlas'
import locales from '../../locales.json' with { type: 'json' }
import type {
  DiscoverErrorContext,
  DiscoverInput,
  DiscoverInputObject,
  DiscoverMethodsConfig,
  DiscoverMethodsConfigDefaults,
  DiscoverMethodsConfigInternal,
  DiscoverOnErrorFn,
  DiscoverUriEntry,
  FetchedPage,
  FetchFn,
  ResolveUrlFn,
} from '../types.js'
import type { FeedMethodData } from '../uris/feed/types.js'
import { createRefusedUrlError, resolveBaseHref, withUrlHooks } from '../utils.js'

type ExtractedPage = DiscoverInputObject & {
  [keptPageKey]?: { url: string; keptUrl: string }
}

export const htmlAcceptHeader = createAcceptHeader([...htmlMimeTypes, ...genericHtmlMimeTypes])

// The same page answers under https, with www, with a trailing slash, without the fragment and
// with the query reordered.
export const samePageOptions: NormalizeOptions = {
  stripScheme: true,
  stripWww: true,
  stripTrailingSlash: true,
  stripFragment: true,
  sortQueryParams: true,
  stripEmptyQuery: true,
  stripAuthentication: true,
  normalizeEncoding: true,
}

// A platform that retired a host still reads the old host's URLs, so the page is fetched at its
// main URL and the old host is never fetched. A page table reads the platform's feed URLs too,
// so a feed is fetched as it is, or its page would replace it.
export const resolveInputUrl = (input: string, hooks: ComposedUrlHooks): string | undefined => {
  const url = hooks.resolveTypedUrl(input)

  if (!url) {
    return
  }

  if (defaultPlatforms.some((platform) => platform.feeds.getFeedHint(url))) {
    return url
  }

  for (const platform of defaultPlatforms) {
    const mainUrl = platform.pages.getMainUrl(url)

    if (mainUrl) {
      return hooks.resolveUrl(mainUrl)
    }
  }

  return url
}

// A page under the url the server answered with. Its own url is resolved already and may keep the
// spelling of a server, so it is requested unrepaired.
export const fetchPage = async (
  url: string,
  fetchFn: FetchFn,
  hooks: ComposedUrlHooks,
  acceptHeader = htmlAcceptHeader,
): Promise<FetchedPage> => {
  const fetchResolved = withUrlHooks(fetchFn, { ...hooks, ...hooks.unrepaired }, [])
  const response = await fetchResolved(url, { headers: { Accept: acceptHeader } })
  const keptUrl = getKeptUrl(url, response)
  // A URL in the middle of the redirects never went through the caller's resolver.
  const isKeptUrlAllowed = isPresent(hooks.unrepaired.resolveUrl(keptUrl))

  return {
    url: response.url,
    content: isString(response.body) ? response.body : undefined,
    headers: response.headers,
    status: response.status,
    keptUrl: isKeptUrlAllowed ? keptUrl : response.url,
  }
}

// The URL to keep of a page an extractFn gets, with the final URL it belongs to. A spread copies a
// symbol key, so a copy of the page keeps it.
export const keptPageKey = Symbol('keptPage')

// The page of an input, or nothing when the hooks refuse its url. An object input brings its own
// page, so one whose url is refused keeps the url as given.
export const normalizeInput = async (
  input: DiscoverInput,
  fetchFn: FetchFn,
  hooks: ComposedUrlHooks,
  onError?: DiscoverOnErrorFn,
  acceptHeader?: string,
): Promise<FetchedPage | undefined> => {
  if (isObject(input)) {
    const url = hooks.resolveTypedUrl(input.url)

    if (!url) {
      // A caller without types can leave the url out.
      const refusedUrl = input.url ?? ''

      reportError(onError, createRefusedUrlError(refusedUrl), {
        phase: 'fetchInput',
        url: refusedUrl,
      })

      return { ...input, url: refusedUrl }
    }

    const { [keptPageKey]: page }: ExtractedPage = input
    // A page given another url since has no URL to keep.
    const keptUrl = page?.url === input.url ? page.keptUrl : undefined

    return {
      ...input,
      url,
      keptUrl: hooks.unrepaired.resolveUrl(keptUrl) ?? url,
    }
  }

  const url = resolveInputUrl(input, hooks)

  if (!url) {
    reportError(onError, createRefusedUrlError(input), { phase: 'fetchInput', url: input })

    return
  }

  try {
    return await fetchPage(url, fetchFn, hooks, acceptHeader)
  } catch (error) {
    reportError(onError, error, { phase: 'fetchInput', url })
  }

  // When the fetch fails, return the URL without content so that URL-only
  // methods like guess can still run.
  return { url }
}

// The links an Atom feed carries as its own, and an RSS or RDF feed through the Atom namespace.
export const getFeedLinks = (parsed: FeedMethodData): Array<Atom.Link<string>> | undefined => {
  const { format, feed } = parsed

  switch (format) {
    case 'rss':
    case 'rdf':
      return feed.atom?.links
    case 'atom':
      return feed.links
    case 'json':
      return
  }
}

export const getFeedSiteUrl = (parsed: FeedMethodData): string | undefined => {
  const { format, feed } = parsed
  // An Atom link with no rel is an alternate link.
  // See: https://www.rfc-editor.org/rfc/rfc4287#section-4.2.7.2.
  const link = getFeedLinks(parsed)?.find((link) => {
    return isRelation(link.rel ?? 'alternate', 'alternate')
  })

  switch (format) {
    case 'rss':
    case 'rdf':
      return link?.href ?? feed.link
    case 'atom':
      return link?.href
    case 'json':
      return feed.home_page_url
  }
}

// The url a feed's links resolve against: the xml:base of its root element, or the url of the feed.
// See: https://www.rfc-editor.org/rfc/rfc4287#section-2.
export const resolveFeedBaseUrl = (
  parsed: FeedMethodData,
  feedUrl: string | undefined,
  resolveUrlFn: ResolveUrlFn,
): string | undefined => {
  const xmlBase = parsed.format === 'json' ? undefined : parsed.feed.xml?.base

  return resolveBaseHref(xmlBase, feedUrl, resolveUrlFn)
}

// onError is where failures get reported, so a throw or a rejection from it has nowhere to go
// and a broken callback cannot end discovery.
export const reportError = (
  onError: DiscoverOnErrorFn | undefined,
  error: unknown,
  context: DiscoverErrorContext,
): void => {
  callQuietly(onError, error, context)
}

// Runs a user-supplied function. A throw never ends discovery: it is reported through onError
// and the fallback is used. The fallback also stands in when the function returns nothing, and
// it is the URL named in the report unless another one is given.
export const attempt = <TValue, TFallback>(
  callback: () => TValue,
  fallback: TFallback,
  phase: DiscoverErrorContext['phase'],
  onError: DiscoverOnErrorFn | undefined,
  url?: string,
): NonNullable<TValue> | TFallback => {
  const context: DiscoverErrorContext = {
    phase,
    url: url ?? (isString(fallback) ? fallback : undefined),
  }

  try {
    const result = callback()

    // A function typed as sync can still be async. A promise is no value to a sync caller, so
    // the fallback is used, and a rejection is reported the same way as a throw.
    if (isThenable(result)) {
      void Promise.resolve(result).catch((error) => reportError(onError, error, context))

      return fallback
    }

    return result ?? fallback
  } catch (error) {
    reportError(onError, error, context)

    return fallback
  }
}

const fileExtensionRegex = /\.([^./]+)$/

// A file with an ignored extension is skipped, as validating it downloads the whole file.
const isFetchableUri = (uri: string, ignoredExtensions: Array<string>): boolean => {
  // biome-ignore lint/plugin/noUrlHookBypass: The uri is a resolved url or its match form, typed as a plain string.
  const pathname = parseUrl(uri)?.pathname ?? ''
  const extension = fileExtensionRegex.exec(pathname)?.[1]

  return !isAnyOf(extension, ignoredExtensions)
}

export const normalizeUriEntry = (
  entry: DiscoverUriEntry,
  resolveUrlFn: ResolveUrlFn,
  baseUrl: string | undefined,
  ignoredExtensions: Array<string> = [],
  readMatchUrl: (url: string) => string = (url) => url,
): DiscoverUriEntry | undefined => {
  const { uri } = entry
  // The match form can name the file a wrapper hides, or be a key that names no url at all.
  const isFetchable = (resolvedUri: string): boolean => {
    return [resolvedUri, readMatchUrl(resolvedUri)].every((url) => {
      return isFetchableUri(url, ignoredExtensions)
    })
  }

  if (isString(uri)) {
    const resolvedUri = resolveUrlFn(uri, baseUrl)

    if (!resolvedUri || !isFetchable(resolvedUri)) {
      return
    }

    return {
      ...entry,
      uri: resolvedUri,
    }
  }

  const resolvedUris = uri
    .map((alternative) => resolveUrlFn(alternative, baseUrl))
    .filter(isPresent)
  const fetchableUris = resolvedUris.filter(isFetchable)

  if (fetchableUris.length === 0) {
    return
  }

  return {
    ...entry,
    uri: fetchableUris,
  }
}

export const stripHash = (url: string): string => {
  return url.split('#')[0]
}

// Drops the alternatives that point at a page already read. An entry left with none is dropped.
export const omitReadPages = (
  entry: DiscoverUriEntry,
  readPageUrls: Array<string>,
  readMatchUrl: (url: string) => string,
): DiscoverUriEntry | undefined => {
  const uris = coerceArray(entry.uri)
  const unread = uris.filter((uri) => !readPageUrls.includes(stripHash(readMatchUrl(uri))))

  if (unread.length === 0) {
    return
  }

  if (unread.length === uris.length) {
    return entry
  }

  return { ...entry, uri: unread.length === 1 ? unread[0] : unread }
}

export const normalizeMethodsConfig = (
  sourceInput: DiscoverInputObject,
  siteInput: DiscoverInputObject | undefined,
  methods: DiscoverMethodsConfig,
  defaults: DiscoverMethodsConfigDefaults,
  hasInputFetchFailed = false,
  requestedUrl?: string,
): DiscoverMethodsConfigInternal => {
  const resolvedInput = siteInput ?? sourceInput

  // Missing content or headers is a usage error, so it throws. After a failed input fetch the
  // caller did nothing wrong and the failure is already reported, so the method is skipped.
  const isAvailable = <TValue>(value: TValue | undefined, message: string): value is TValue => {
    if (value !== undefined) {
      return true
    }

    if (!hasInputFetchFailed) {
      throw new Error(message)
    }

    return false
  }

  // Step 1: Normalize methods (array → object, true → {}).
  const methodsObj = Array.isArray(methods)
    ? Object.fromEntries(methods.map((method) => [method, true]))
    : methods

  // Step 2: Build internal methods config.
  const methodsConfig: DiscoverMethodsConfigInternal = {}

  if (methodsObj.platform && defaults.platform) {
    const platformOptions = methodsObj.platform === true ? {} : methodsObj.platform

    methodsConfig.platform = {
      content: resolvedInput.content,
      headers: resolvedInput.headers,
      options: {
        ...defaults.platform,
        ...platformOptions,
        baseUrl: resolvedInput.url,
        requestedUrl: requestedUrl ?? platformOptions.requestedUrl,
      },
    }
  }

  if (
    methodsObj.feed &&
    defaults.feed &&
    isAvailable(sourceInput.content, locales.errors.feedMethodRequiresContent)
  ) {
    const feedOptions = methodsObj.feed === true ? {} : methodsObj.feed

    methodsConfig.feed = {
      content: sourceInput.content,
      options: {
        ...defaults.feed,
        ...feedOptions,
      },
    }
  }

  if (
    methodsObj.html &&
    defaults.html &&
    isAvailable(resolvedInput.content, locales.errors.htmlMethodRequiresContent)
  ) {
    const htmlOptions = methodsObj.html === true ? {} : methodsObj.html

    methodsConfig.html = {
      html: resolvedInput.content,
      options: {
        ...defaults.html,
        ...htmlOptions,
        baseUrl: resolvedInput.url,
      },
    }
  }

  if (
    methodsObj.headers &&
    defaults.headers &&
    isAvailable(resolvedInput.headers, locales.errors.headersMethodRequiresHeaders)
  ) {
    const headersOptions = methodsObj.headers === true ? {} : methodsObj.headers

    methodsConfig.headers = {
      headers: resolvedInput.headers,
      options: {
        ...defaults.headers,
        ...headersOptions,
        baseUrl: resolvedInput.url,
      },
    }
  }

  if (methodsObj.guess && defaults.guess) {
    const guessOptions = methodsObj.guess === true ? {} : methodsObj.guess

    methodsConfig.guess = {
      options: {
        ...defaults.guess,
        // Page HTML for section-link scanning. Explicit method options may override it.
        content: resolvedInput.content,
        ...guessOptions,
        baseUrl: resolvedInput.url,
      },
    }
  }

  return methodsConfig
}
