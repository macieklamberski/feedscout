import {
  type ComposedUrlHooks,
  coerceArray,
  getKeptUrl,
  isObject,
  isPresent,
  isString,
  normalizeUrl,
} from 'trousse'
import {
  type DiscoverInput,
  type DiscoverInputObject,
  type DiscoverMethod,
  type DiscoverMethodsConfigDefaults,
  type DiscoverOptionsInternal,
  type DiscoverResult,
  type DiscoverStep,
  type DiscoverUriEntry,
  discoverMethodOrder,
  type FetchedPage,
  type ResolveUrlFn,
} from '../types.js'
import { discoverUris } from '../uris/index.js'
import {
  defaultHooks,
  keepsServerSpelling,
  processConcurrently,
  releaseParsedPage,
  toPositiveInteger,
  withAnsweredUrls,
  withTextBody,
} from '../utils.js'
import { composeDiscoverHooks, composeMethodHooks } from './defaults.js'
import {
  attempt,
  fetchPage,
  keptPageKey,
  normalizeInput,
  normalizeMethodsConfig,
  normalizeUriEntry,
  omitReadPages,
  reportError,
  resolveInputUrl,
  stripHash,
} from './utils.js'

// A page links a feed with its query pairs in any order, as `?tags=x&output=rss2` for the
// `?output=rss2&tags=x` a handler builds, and both are one feed.
const getDedupeKey = (matchedUri: string): string => {
  return normalizeUrl(matchedUri, { sortQueryParams: true })
}

// Fallback guesses are tried after `maxUris` may be spent, so they are limited on their own.
const maxFallbackGuesses = 50

// A result under the URL its page was fetched from comes back under the URL to keep. An extractor
// that sets another URL keeps its own.
const keepUrl = <TValid>(
  result: DiscoverResult<TValid>,
  fetchedUrl: string,
  keptUrl: string | undefined,
): DiscoverResult<TValid> => {
  if (!keptUrl || result.url !== fetchedUrl) {
    return result
  }

  return { ...result, url: keptUrl }
}

const runDiscover = async <TValid>(
  input: DiscoverInput,
  options: DiscoverOptionsInternal<TValid>,
  defaults: DiscoverMethodsConfigDefaults,
): Promise<Array<DiscoverResult<TValid>>> => {
  const {
    methods,
    extractFn,
    resolveSiteUrlFn,
    isEmptyInputFn,
    ignoredExtensions,
    acceptHeader,
    stopOnFirstMethod = false,
    stopOnFirstResult = false,
    concurrency,
    maxUris,
    includeInvalid = false,
    onProgress,
    onStep,
    onError,
    answeredUrls = [],
  } = options
  const fetchFn = withAnsweredUrls(withTextBody(options.fetchFn), answeredUrls)
  const hooks = composeDiscoverHooks(options)

  const readDedupeKey = (url: string): string => {
    return getDedupeKey(hooks.unrepaired.matchUrl(url))
  }

  const reportStep = (step: DiscoverStep): void => {
    const url = 'url' in step ? step.url : undefined

    attempt(() => onStep?.(step), undefined, 'onStep', onError, url)
  }

  // An invalid number would hang the worker loop or fetch nothing.
  const safeConcurrency = toPositiveInteger(concurrency, 3)
  // No limit is a valid choice, which toPositiveInteger would read as invalid.
  const safeMaxUris =
    maxUris === Number.POSITIVE_INFINITY ? maxUris : toPositiveInteger(maxUris, 50)

  // Normalize input: string → fetch URL, object → use provided content.
  const inputUrl = isString(input) ? input : undefined
  let requestedUrl = inputUrl ? resolveInputUrl(inputUrl, hooks) : undefined

  if (inputUrl) {
    reportStep({ step: 'fetchInput', status: 'start', url: inputUrl })
  }

  const fetchedInput = await normalizeInput(requestedUrl ?? input, fetchFn, hooks, onError)

  if (inputUrl) {
    reportStep({ step: 'fetchInput', status: 'end', url: inputUrl })
  }

  if (!fetchedInput) {
    return []
  }

  const extractPage = async (page: FetchedPage, content: string) => {
    const { url, headers, status, keptUrl } = page
    const value = { url, content, headers, status }

    // A search on the page repairs its URL, which would change the spelling of a server.
    if (!keptUrl || (keptUrl === url && defaultHooks.resolveTypedUrl(url) === url)) {
      return extractFn(value)
    }

    const markedValue = { ...value, [keptPageKey]: { url, keptUrl } }
    const result = await extractFn(markedValue)

    if (!Object.hasOwn(result, keptPageKey)) {
      return result
    }

    // An extractor can return the page with more fields.
    const cleanResult = { ...result }

    Reflect.deleteProperty(cleanResult, keptPageKey)

    return cleanResult
  }

  const { keptUrl: keptInputUrl, ...sourceInput } = fetchedInput

  const hasInputFetchFailed = !isObject(input) && sourceInput.content === undefined
  // An object input whose url the hooks refuse has no page url: nothing resolves against it or is
  // built from it, and only the links its content writes in full are read.
  const isUrlRefused = isObject(input) && !keptInputUrl
  const sourceUrl = isUrlRefused ? undefined : sourceInput.url
  // A saved feed can come with a `file:` url. It is the caller's own name for the content, and no
  // hook accepts one, so only a refused http url keeps the content from being read as a feed.
  const isRefusedInput = !sourceUrl && isPresent(defaultHooks.resolveTypedUrl(sourceInput.url))

  // Step 1: Check if content is already valid (only if content is provided).
  if (sourceInput.content && !isRefusedInput) {
    try {
      const result = await extractPage(fetchedInput, sourceInput.content)

      if (result.isValid) {
        return [keepUrl(result, sourceInput.url, keptInputUrl)]
      }
    } catch (error) {
      reportError(onError, error, { phase: 'extractFn', url: sourceInput.url })
    }
  }

  // Step 1.5: Resolve site input if resolveSiteUrlFn is provided.
  let siteInput: DiscoverInputObject | undefined

  if (resolveSiteUrlFn) {
    // An empty url is no base, and a resolver on `new URL` throws on one.
    const resolveSiteLink: ResolveUrlFn = (url, baseUrl) => {
      return hooks.resolveUrl(url, baseUrl || undefined)
    }
    const readSiteUrl = (url: string): string | undefined => {
      return attempt(
        () => resolveSiteUrlFn({ ...sourceInput, url }, resolveSiteLink, hooks.unrepaired.matchUrl),
        undefined,
        'resolveSiteUrlFn',
        onError,
        sourceInput.url,
      )
    }
    let namedSiteUrl = readSiteUrl(isRefusedInput ? '' : sourceInput.url)

    // An answer that changes with the refused url is built from it, or is the site of the platform
    // that serves the feed.
    if (isRefusedInput && namedSiteUrl && readSiteUrl(sourceInput.url) !== namedSiteUrl) {
      namedSiteUrl = undefined
    }

    // A feed can name a `file:` or `data:` URL as its site, which a fetch function may well read.
    const siteHooks = keepsServerSpelling(namedSiteUrl, answeredUrls, hooks)
      ? hooks.unrepaired
      : hooks
    const siteUrl = siteHooks.resolveUrl(namedSiteUrl)

    if (siteUrl) {
      reportStep({ step: 'resolveSiteUrl', status: 'start', url: siteUrl })

      try {
        siteInput = await fetchPage(siteUrl, fetchFn, hooks)

        requestedUrl = siteUrl
      } catch (error) {
        reportError(onError, error, { phase: 'resolveSiteUrl', url: siteUrl })
      }

      reportStep({ step: 'resolveSiteUrl', status: 'end', url: siteUrl })
    }
  }

  // Step 2: Build methods config from input and selected methods.
  const pageUrl = siteInput ? siteInput.url : sourceUrl
  const methodsConfig = normalizeMethodsConfig(
    sourceInput,
    siteInput,
    methods,
    defaults,
    hasInputFetchFailed,
    requestedUrl,
  )

  if (methodsConfig.feed) {
    methodsConfig.feed.baseUrl = sourceUrl
  }

  if (!pageUrl) {
    methodsConfig.platform = undefined
    methodsConfig.guess = undefined

    if (methodsConfig.html) {
      methodsConfig.html.options.baseUrl = undefined
    }
  }

  // The input is the address of one feed, not a page of a site. On a host shared by many authors, a
  // guess beside it is another author's feed.
  if (!siteInput && isEmptyInputFn?.(sourceInput)) {
    methodsConfig.guess = undefined
  }

  // Step 3: Discover URIs using selected methods.
  reportStep({ step: 'collect', status: 'start' })

  const urisByMethod = await discoverUris(methodsConfig, fetchFn, options, answeredUrls)

  reportStep({ step: 'collect', status: 'end' })

  // Step 4: Normalize and deduplicate URIs per method group, deduping across groups.
  const seen = new Set<string>()
  // A link to a page already read, such as `#` or `#feeds`, is that page again and no feed.
  const readPageUrls = [
    sourceInput.content ? sourceInput.url : undefined,
    siteInput?.content ? siteInput.url : undefined,
  ]
    .filter((url) => url !== undefined)
    .map((url) => stripHash(hooks.unrepaired.matchUrl(url)))
  const methodGroups: Array<{
    method: DiscoverMethod
    methodHooks: ComposedUrlHooks
    entries: Array<DiscoverUriEntry>
    isFallback: boolean
  }> = []
  let remaining = safeMaxUris

  // A method that ran keeps its group even when empty, so onStep reports it as a step with no
  // candidates.
  for (const method of discoverMethodOrder) {
    const methodConfig = methodsConfig[method]

    if (!methodConfig) {
      continue
    }

    const methodHooks = composeMethodHooks(options, methodConfig.options)
    const isFallback = method === 'guess' && !!methodsConfig.guess?.options.onlyIfNoneFound

    // Guess is the last method, so no other one draws on this limit.
    if (isFallback) {
      remaining = maxFallbackGuesses
    }

    if (remaining <= 0) {
      methodGroups.push({ method, methodHooks, entries: [], isFallback })
      continue
    }

    const rawUris = urisByMethod[method] ?? []

    // A relative URI belongs to the page it was found on. When the input is a feed, that is the
    // site page for every method except Feed, which reads the feed itself.
    const baseUrl = method === 'feed' ? sourceUrl : pageUrl
    const resolveUri: ResolveUrlFn = (uri, base) => {
      // The Headers method returns links as written. The others return urls the hooks read, or ones
      // built on a url the server answered with.
      const isUnrepaired =
        method !== 'headers' && keepsServerSpelling(uri, answeredUrls, methodHooks)

      return (isUnrepaired ? methodHooks.unrepaired : methodHooks).resolveUrl(uri, base)
    }
    const normalized = rawUris
      .map((entry) => {
        return normalizeUriEntry(
          entry,
          resolveUri,
          baseUrl,
          ignoredExtensions,
          hooks.unrepaired.matchUrl,
        )
      })
      .map((entry) =>
        entry ? omitReadPages(entry, readPageUrls, hooks.unrepaired.matchUrl) : undefined,
      )
      .filter((entry) => entry !== undefined)

    // Each alternative counts on its own, so a page link to a URL that a platform entry already
    // offers as one of its alternatives is not fetched a second time.
    const unique = normalized.filter((entry) => {
      const keys = coerceArray(entry.uri).map(readDedupeKey)

      if (keys.some((key) => seen.has(key))) {
        return false
      }

      for (const key of keys) {
        seen.add(key)
      }

      return true
    })

    const capped = unique.slice(0, remaining)

    // A candidate past the limit is never fetched, so a fallback guess may still offer its URL.
    for (const entry of unique.slice(remaining)) {
      for (const uri of coerceArray(entry.uri)) {
        seen.delete(readDedupeKey(uri))
      }
    }

    remaining -= capped.length
    methodGroups.push({ method, methodHooks, entries: capped, isFallback })
  }

  // Step 5: Validate discovered URIs.
  // Fallback guesses may never run, so they join the total once they start.
  let total = methodGroups.reduce((sum, group) => {
    return group.isFallback ? sum : sum + group.entries.length
  }, 0)
  const recorded: Array<{
    entryIndex: number
    keys: Array<string>
    result: DiscoverResult<TValid>
  }> = []
  const recordedKeys = new Set<string>()

  let tested = 0
  let found = 0

  // A redirect to a signed URL ends on another one each time, so a repeat shares the final URL or
  // the URL to keep. URLs compare as matchUrlFn gives, and an invalid result repeats no valid one.
  const recordResult = (
    result: DiscoverResult<TValid>,
    finalUrl: string,
    entryIndex: number,
  ): void => {
    const keys = [finalUrl, result.url].map((url) => `${result.isValid} ${readDedupeKey(url)}`)

    if (result.isValid && !keys.some((key) => recordedKeys.has(key))) {
      found += 1
    }

    for (const key of keys) {
      recordedKeys.add(key)
    }

    recorded.push({ entryIndex, keys, result })
  }

  const fetchAndExtract = async (
    url: string,
    methodHooks: ComposedUrlHooks,
  ): Promise<{ extracted: DiscoverResult<TValid>; finalUrl: string }> => {
    try {
      const page = await fetchPage(url, fetchFn, methodHooks, acceptHeader)
      const result = await extractPage(page, page.content ?? '')
      // An extractor can set the URL to the topic of a hub, the URL to keep without its `#` part.
      const keptUrls = page.keptUrl ? [page.keptUrl, stripHash(page.keptUrl)] : []

      // A response can lack the `#` part, and icons.svg#light and icons.svg#dark are two icons.
      const finalUrl = getKeptUrl(url, {
        url: keptUrls.includes(result.url) ? page.url : result.url,
      })

      return { extracted: keepUrl(result, page.url, page.keptUrl), finalUrl }
    } catch (error) {
      return { extracted: { url, isValid: false, error }, finalUrl: url }
    }
  }

  const processUri = async (
    entry: DiscoverUriEntry,
    method: DiscoverMethod,
    methodHooks: ComposedUrlHooks,
    entryIndex: number,
  ): Promise<void> => {
    const alternatives = coerceArray(entry.uri)

    for (const [index, url] of alternatives.entries()) {
      const { extracted, finalUrl } = await fetchAndExtract(url, methodHooks)
      const result = entry.hint
        ? { ...extracted, method, hint: entry.hint }
        : { ...extracted, method }

      recordResult(result, finalUrl, entryIndex)

      // The total counts candidates, so a candidate counts as tested once no alternative is left
      // to try.
      if (result.isValid || index === alternatives.length - 1) {
        tested += 1
      }

      attempt(
        () => onProgress?.({ tested, total, found, current: url, method, result }),
        undefined,
        'onProgress',
        onError,
        url,
      )

      if (result.isValid) {
        break
      }
    }
  }

  let entryOffset = 0

  for (const { method, methodHooks, entries, isFallback } of methodGroups) {
    if ((stopOnFirstResult || isFallback) && found > 0) {
      break
    }

    if (isFallback) {
      total += entries.length
    }

    const foundBefore = found

    reportStep({ step: 'validate', status: 'start', method, total: entries.length })

    const validateEntry = (entry: DiscoverUriEntry, index: number): Promise<void> => {
      return processUri(entry, method, methodHooks, entryOffset + index)
    }

    await processConcurrently(entries, validateEntry, {
      concurrency: safeConcurrency,
      shouldStop: () => {
        return stopOnFirstResult && found > 0
      },
    })

    reportStep({
      step: 'validate',
      status: 'end',
      method,
      total: entries.length,
      found: found - foundBefore,
    })

    entryOffset += entries.length

    if (stopOnFirstMethod && found > foundBefore) {
      break
    }
  }

  // Candidates finish in any order, so the results follow the order the candidates were listed in.
  recorded.sort((first, second) => first.entryIndex - second.entryIndex)

  // Candidates that redirect to one URL, like /feed and /rss on WordPress, are one result, under
  // the URL to keep for the earliest one, so its method and hint do not depend on fetch timing.
  const listedKeys = new Set<string>()
  const results: Array<DiscoverResult<TValid>> = []

  for (const { keys, result } of recorded) {
    if (!keys.some((key) => listedKeys.has(key))) {
      results.push(result)
    }

    for (const key of keys) {
      listedKeys.add(key)
    }
  }

  const firstValid = results.find((result) => result.isValid)

  return results.filter((result) => {
    if (!result.isValid) {
      return includeInvalid
    }

    // Candidates checked at the same time can all be valid before the run stops.
    return !stopOnFirstResult || result === firstValid
  })
}

export const discover = async <TValid>(
  input: DiscoverInput,
  options: DiscoverOptionsInternal<TValid>,
  defaults: DiscoverMethodsConfigDefaults,
): Promise<Array<DiscoverResult<TValid>>> => {
  try {
    return await runDiscover(input, options, defaults)
  } finally {
    releaseParsedPage()
  }
}
