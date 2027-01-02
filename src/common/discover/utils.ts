import {
  type ComposedUrlHooks,
  coerceArray,
  isAnyOf,
  isInteger,
  isObject,
  isPresent,
  isString,
  type NormalizeOptions,
  normalizeUrl,
  parseUrl,
} from 'trousse'
import { defaultPlatforms } from 'urlatlas'
import locales from '../../locales.json' with { type: 'json' }
import type {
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
import { reportError } from '../utils/errors.js'
import { createRefusedUrlError, fetchPage } from '../utils/fetch.js'

type ProcessConcurrentlyOptions = {
  concurrency: number
  shouldStop?: () => boolean
}

export const toPositiveInteger = (value: number | undefined, fallback: number): number => {
  return isInteger(value) && value >= 1 ? value : fallback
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

// A page links a feed with its query pairs in any order, as `?tags=x&output=rss2` for the
// `?output=rss2&tags=x` a handler builds, and both are one feed.
export const getDedupeKey = (url: string, hooks: ComposedUrlHooks): string => {
  return normalizeUrl(hooks.unrepaired.matchUrl(url), { sortQueryParams: true })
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

    return {
      ...input,
      url,
      keptUrl: url,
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
