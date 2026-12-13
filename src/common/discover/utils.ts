import type { Atom } from 'feedsmith'
import {
  coerceArray,
  createAcceptHeader,
  genericHtmlMimeTypes,
  htmlMimeTypes,
  isAnyOf,
  isFunction,
  isHttpUrl,
  isObject,
  isPresent,
  isString,
  parseUrl,
  resolveFeedScheme,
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
  FetchFn,
  RepairUrlFn,
  ResolveUrlFn,
} from '../types.js'
import type { FeedMethodData } from '../uris/feed/types.js'

export const htmlAcceptHeader = createAcceptHeader([...htmlMimeTypes, ...genericHtmlMimeTypes])

// A platform that retired a host still reads the old host's URLs, so the page is fetched at its
// main URL and the old host is never fetched. A URL no platform reads is fetched as it is.
export const resolveInputUrl = (input: string, repairUrlFn?: RepairUrlFn): string => {
  const url = resolveFeedScheme(repairUrlFn ? repairUrlFn(input) : input)

  for (const platform of defaultPlatforms) {
    const mainUrl = platform.pages.getMainUrl(url)

    if (mainUrl) {
      return mainUrl
    }
  }

  return url
}

export const normalizeInput = async (
  input: DiscoverInput,
  fetchFn: FetchFn,
  onError?: DiscoverOnErrorFn,
  acceptHeader = htmlAcceptHeader,
  repairUrlFn?: RepairUrlFn,
): Promise<DiscoverInputObject> => {
  if (isObject(input)) {
    return input
  }

  // A feed or podcast scheme, such as feed:// or itpc://, names an https URL. A JavaScript caller
  // can still pass null or an array here, which goes to the fetch as it is.
  const url = isString(input) ? resolveInputUrl(input, repairUrlFn) : input

  try {
    const response = await fetchFn(url, { headers: { Accept: acceptHeader } })

    return {
      url: response.url,
      content: isString(response.body) ? response.body : undefined,
      headers: response.headers,
      status: response.status,
    }
  } catch (error) {
    reportError(onError, error, { phase: 'fetchInput', url })
  }

  // When the fetch fails, return the URL without content so that URL-only
  // methods like guess can still run.
  return { url }
}

const getLinkOfType = (links: Array<Atom.Link<string>> | undefined, rel: string) => {
  return links?.find((link) => link.rel === rel)
}

export const getFeedSiteUrl = (parsed: FeedMethodData): string | undefined => {
  const { format, feed } = parsed

  switch (format) {
    case 'rss':
    case 'rdf':
      return getLinkOfType(feed.atom?.links, 'alternate')?.href ?? feed.link
    case 'atom':
      return getLinkOfType(feed.links, 'alternate')?.href
    case 'json':
      return feed.home_page_url
  }
}

const isThenable = (value: unknown): value is PromiseLike<unknown> => {
  return isObject(value) && 'then' in value && isFunction(value.then)
}

// onError is where failures get reported, so an error thrown from it has nowhere to go. It is
// swallowed, so that a broken callback cannot end discovery.
export const reportError = (
  onError: DiscoverOnErrorFn | undefined,
  error: unknown,
  context: DiscoverErrorContext,
): void => {
  try {
    const result: unknown = onError?.(error, context)

    // A function typed as sync can still be async. Its rejection has nowhere to go either.
    if (isThenable(result)) {
      void Promise.resolve(result).catch(() => {})
    }
  } catch {}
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

// A resolve that throws counts as one that returned its input unchanged, and the throw is reported.
// The answer is kept only when it is an absolute http(s) URL, so a URI the resolve answers nothing
// for, a relative one or one with another scheme, such as a `javascript:` link, is dropped.
export const resolveDiscoveredUri = (
  uri: string,
  resolveUrlFn: ResolveUrlFn,
  baseUrl: string | undefined,
  onError?: DiscoverOnErrorFn,
): string | undefined => {
  let resolvedUri: string | undefined

  try {
    resolvedUri = resolveUrlFn(uri, baseUrl)
  } catch (error) {
    reportError(onError, error, { phase: 'resolveUrlFn', url: uri })
    resolvedUri = uri
  }

  if (!resolvedUri || !isHttpUrl(resolvedUri)) {
    return
  }

  return resolvedUri
}

// A file with an ignored extension is skipped, as validating it downloads the whole file.
const isFetchableUri = (uri: string, ignoredExtensions: Array<string>): boolean => {
  const pathname = parseUrl(uri)?.pathname ?? ''
  const extension = fileExtensionRegex.exec(pathname)?.[1]

  return !isAnyOf(extension, ignoredExtensions)
}

export const normalizeUriEntry = (
  entry: DiscoverUriEntry,
  resolveUrlFn: ResolveUrlFn,
  baseUrl: string | undefined,
  onError?: DiscoverOnErrorFn,
  ignoredExtensions: Array<string> = [],
): DiscoverUriEntry | undefined => {
  const { uri } = entry

  if (isString(uri)) {
    const resolvedUri = resolveDiscoveredUri(uri, resolveUrlFn, baseUrl, onError)

    if (!resolvedUri || !isFetchableUri(resolvedUri, ignoredExtensions)) {
      return
    }

    return {
      ...entry,
      uri: resolvedUri,
    }
  }

  const resolvedUris = uri
    .map((alternative) => resolveDiscoveredUri(alternative, resolveUrlFn, baseUrl, onError))
    .filter(isPresent)
  const fetchableUris = resolvedUris.filter((resolvedUri) => {
    return isFetchableUri(resolvedUri, ignoredExtensions)
  })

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
  readPageUrls: Set<string>,
  readMatchUrl: (url: string) => string = (url) => url,
): DiscoverUriEntry | undefined => {
  const uris = coerceArray(entry.uri)
  const unread = uris.filter((uri) => !readPageUrls.has(stripHash(readMatchUrl(uri))))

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
    if (!resolvedInput.url) {
      throw new Error(locales.errors.platformMethodRequiresUrl)
    }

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
    if (!resolvedInput.url) {
      throw new Error(locales.errors.guessMethodRequiresUrl)
    }

    const guessOptions = methodsObj.guess === true ? {} : methodsObj.guess

    methodsConfig.guess = {
      options: {
        ...defaults.guess,
        // Page HTML for section-link scanning; explicit method options may override it.
        content: resolvedInput.content,
        ...guessOptions,
        baseUrl: resolvedInput.url,
      },
    }
  }

  return methodsConfig
}
