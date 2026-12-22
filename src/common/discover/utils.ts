import type { Atom } from 'feedsmith'
import {
  addMissingScheme,
  callQuietly,
  coerceArray,
  createAcceptHeader,
  genericHtmlMimeTypes,
  htmlMimeTypes,
  isAnyOf,
  isNonEmptyString,
  isObject,
  isPresent,
  isRelation,
  isString,
  isThenable,
  parseUrl,
  resolveFeedScheme,
} from 'trousse'
import { defaultPlatforms } from 'urlatlas'
import locales from '../../locales.json' with { type: 'json' }
import type {
  ComposedDiscoverHooks,
  DiscoverErrorContext,
  DiscoverInput,
  DiscoverInputObject,
  DiscoverMethodsConfig,
  DiscoverMethodsConfigDefaults,
  DiscoverMethodsConfigInternal,
  DiscoverOnErrorFn,
  DiscoverUriEntry,
  FetchFn,
  ResolveUrlFn,
} from '../types.js'
import type { FeedMethodData } from '../uris/feed/types.js'
import { createRefusedUrlError } from '../utils.js'

export const htmlAcceptHeader = createAcceptHeader([...htmlMimeTypes, ...genericHtmlMimeTypes])

// A url the caller typed, repaired and resolved. One with no scheme, such as `example.com/blog`,
// names an https url, and so does a feed or podcast scheme, such as feed:// or itpc://.
export const resolveCallerUrl = (url: string, hooks: ComposedDiscoverHooks): string | undefined => {
  // A JavaScript caller can pass anything as a url.
  const repairedUrl = isString(url) ? hooks.link.repairUrl(url) : undefined

  if (!isNonEmptyString(repairedUrl)) {
    return
  }

  return hooks.link.resolveUrl(resolveFeedScheme(addMissingScheme(repairedUrl)))
}

// A platform that retired a host still reads the old host's URLs, so the page is fetched at its
// main URL and the old host is never fetched. A URL no platform reads is fetched as it is.
export const resolveInputUrl = (
  input: string,
  hooks: ComposedDiscoverHooks,
): string | undefined => {
  const url = resolveCallerUrl(input, hooks)

  if (!url) {
    return
  }

  for (const platform of defaultPlatforms) {
    const mainUrl = platform.pages.getMainUrl(url)

    if (mainUrl) {
      return hooks.link.resolveUrl(mainUrl)
    }
  }

  return url
}

// A page under the url the server answered with. A redirect to a url resolveUrlFn refuses counts as
// a failed fetch.
export const fetchPage = async (
  url: string,
  fetchFn: FetchFn,
  hooks: ComposedDiscoverHooks,
  acceptHeader = htmlAcceptHeader,
): Promise<DiscoverInputObject> => {
  const response = await fetchFn(url, { headers: { Accept: acceptHeader } })
  // A cached or constructed Response has an empty url.
  const responseUrl = hooks.answer.resolveUrl(response.url || url, url)

  if (!responseUrl) {
    throw createRefusedUrlError(response.url)
  }

  return {
    url: responseUrl,
    content: isString(response.body) ? response.body : undefined,
    headers: response.headers,
    status: response.status,
  }
}

// The page of an input, or nothing when the hooks refuse its url. An object input brings its own
// page, so one whose url is refused keeps the url as given.
export const normalizeInput = async (
  input: DiscoverInput,
  fetchFn: FetchFn,
  hooks: ComposedDiscoverHooks,
  acceptHeader?: string,
): Promise<DiscoverInputObject | undefined> => {
  const { onError } = hooks.urlHooks

  if (isObject(input)) {
    return {
      ...input,
      url: resolveCallerUrl(input.url, hooks) ?? input.url,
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

// An Atom link with no rel is an alternate link.
// See: https://www.rfc-editor.org/rfc/rfc4287#section-4.2.7.2.
const getLinkOfType = (links: Array<Atom.Link<string>> | undefined, rel: string) => {
  return links?.find((link) => isRelation(link.rel ?? 'alternate', rel))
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
  // biome-ignore lint/plugin/noUrlHookBypass: The uri is the answer of the method's resolve step, typed as a plain string.
  const pathname = parseUrl(uri)?.pathname ?? ''
  const extension = fileExtensionRegex.exec(pathname)?.[1]

  return !isAnyOf(extension, ignoredExtensions)
}

export const normalizeUriEntry = (
  entry: DiscoverUriEntry,
  resolveUrlFn: ResolveUrlFn,
  baseUrl: string | undefined,
  ignoredExtensions: Array<string> = [],
): DiscoverUriEntry | undefined => {
  const { uri } = entry

  if (isString(uri)) {
    const resolvedUri = resolveUrlFn(uri, baseUrl)

    if (!resolvedUri || !isFetchableUri(resolvedUri, ignoredExtensions)) {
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
  readMatchUrl: (url: string) => string,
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
