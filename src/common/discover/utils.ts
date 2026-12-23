import type { Atom } from 'feedsmith'
import {
  callQuietly,
  coerceArray,
  createAcceptHeader,
  genericHtmlMimeTypes,
  getHostname,
  htmlMimeTypes,
  isAnyOf,
  isHostOf,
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

const leadingWwwRegex = /^(https?:\/\/)www\./i

// A repairUrlFn that answers an empty string or no string keeps the url the caller passed.
const repairInputUrl = (url: string, repairUrlFn?: RepairUrlFn): string => {
  if (!repairUrlFn) {
    return url
  }

  const repaired = repairUrlFn(url)

  if (!isNonEmptyString(repaired)) {
    return url
  }

  return repaired
}

// A platform that retired a host still reads the old host's URLs, so the page is fetched at its
// main URL and the old host is never fetched. A page table reads the platform's feed URLs too,
// so a feed is fetched as it is, or its page would replace it.
export const resolveInputUrl = (input: string, repairUrlFn?: RepairUrlFn): string => {
  const url = resolveFeedScheme(repairInputUrl(input, repairUrlFn))

  for (const platform of defaultPlatforms) {
    if (!platform.feeds.getFeedHint(url)) {
      continue
    }

    const mainFeedUrl = platform.feeds.getMainFeedUrl(url)

    // A host such as www.f.hatena.ne.jp has no valid certificate, so the feed answers only
    // without the www.
    if (mainFeedUrl && isHostOf(url, `www.${getHostname(mainFeedUrl)}`)) {
      return url.replace(leadingWwwRegex, '$1')
    }

    return url
  }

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
  // An object input brings its own page, so only its url goes through the caller's repair.
  if (isObject(input)) {
    if (!isString(input.url)) {
      return input
    }

    return {
      ...input,
      url: repairInputUrl(input.url, repairUrlFn),
    }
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

// A uri a method already repaired takes a resolveUrlFn that skips repair, which is not idempotent.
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
