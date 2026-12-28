import {
  type ComposedUrlHooks,
  coerceArray,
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
  type ResolveUrlFn,
} from '../types.js'
import { readDeclaredUris } from '../uris/html/index.js'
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

const runDiscover = async <TValid>(
  input: DiscoverInput,
  options: DiscoverOptionsInternal<TValid>,
  defaults: DiscoverMethodsConfigDefaults,
): Promise<Array<DiscoverResult<TValid>>> => {
  const {
    methods,
    extractFn,
    resolveSiteUrlFn,
    ignoredExtensions,
    addsDeclaredLinks = false,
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

  const readEntryKeys = (entry: DiscoverUriEntry): Array<string> => {
    return coerceArray(entry.uri).map(readDedupeKey)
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

  const sourceInput = await normalizeInput(requestedUrl ?? input, fetchFn, hooks, onError)

  if (inputUrl) {
    reportStep({ step: 'fetchInput', status: 'end', url: inputUrl })
  }

  if (!sourceInput) {
    return []
  }

  const hasInputFetchFailed = !isObject(input) && sourceInput.content === undefined
  // An object input whose url the hooks refuse has no page url: nothing resolves against it or is
  // built from it, and only the links its content writes in full are read.
  const sourceUrl = isObject(input) ? hooks.resolveTypedUrl(input.url) : sourceInput.url
  // A saved feed can come with a `file:` url. It is the caller's own name for the content, and no
  // hook accepts one, so only a refused http url keeps the content from being read as a feed.
  const isRefusedInput = !sourceUrl && isPresent(defaultHooks.resolveTypedUrl(sourceInput.url))

  // Step 1: Check if content is already valid (only if content is provided).
  if (sourceInput.content && !isRefusedInput) {
    try {
      const result = await extractFn({
        url: sourceInput.url,
        content: sourceInput.content,
        headers: sourceInput.headers,
        status: sourceInput.status,
      })

      if (result.isValid) {
        return [result]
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
  }> = []
  let declaredEntries: Array<DiscoverUriEntry> = []
  let remaining = safeMaxUris

  // A method that ran keeps its group even when empty, so onStep reports it as a step with no
  // candidates.
  for (const method of discoverMethodOrder) {
    const methodConfig = methodsConfig[method]

    if (!methodConfig) {
      continue
    }

    const methodHooks = composeMethodHooks(options, methodConfig.options)

    if (remaining <= 0) {
      methodGroups.push({ method, methodHooks, entries: [] })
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
      const keys = readEntryKeys(entry)

      if (keys.some((key) => seen.has(key))) {
        return false
      }

      for (const key of keys) {
        seen.add(key)
      }

      return true
    })

    const page = stopOnFirstMethod && addsDeclaredLinks ? methodsConfig.html : undefined

    if (method === 'html' && page && methodsConfig.platform) {
      const { resolveUrl, repairUrl } = methodHooks
      const declaredUris = readDeclaredUris(page.html, page.options, resolveUrl, repairUrl)
      const declaredKeys = new Set(declaredUris.map(readDedupeKey))

      declaredEntries = unique
        .filter((entry) => readEntryKeys(entry).some((key) => declaredKeys.has(key)))
        .slice(0, remaining)
    }

    const capped = unique.slice(0, remaining)
    remaining -= capped.length
    methodGroups.push({ method, methodHooks, entries: capped })
  }

  // Step 5: Validate discovered URIs.
  const total = methodGroups.reduce((sum, group) => sum + group.entries.length, 0)
  const recorded: Array<{
    entryIndex: number
    key: string
    result: DiscoverResult<TValid>
  }> = []

  let tested = 0
  let found = 0

  // Candidates that redirect to one URL, like /feed and /rss on WordPress, all come back under
  // the final URL. Only the earliest candidate's result for each URL is kept, whichever finishes
  // first, so its method and hint do not depend on fetch timing. URLs compare as matchUrlFn gives.
  const recordResult = (result: DiscoverResult<TValid>, entryIndex: number): void => {
    const key = readDedupeKey(result.url)
    const existing = recorded.find((record) => {
      return record.key === key && record.result.isValid === result.isValid
    })

    if (!existing) {
      recorded.push({ entryIndex, key, result })

      if (result.isValid) {
        found += 1
      }

      return
    }

    if (entryIndex < existing.entryIndex) {
      existing.entryIndex = entryIndex
      existing.result = result
    }
  }

  const fetchAndExtract = async (
    url: string,
    methodHooks: ComposedUrlHooks,
  ): Promise<DiscoverResult<TValid>> => {
    try {
      const page = await fetchPage(url, fetchFn, methodHooks, acceptHeader)

      return await extractFn({ ...page, content: page.content ?? '' })
    } catch (error) {
      return { url, isValid: false, error }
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
      const extracted = await fetchAndExtract(url, methodHooks)
      const result = entry.hint
        ? { ...extracted, method, hint: entry.hint }
        : { ...extracted, method }

      recordResult(result, entryIndex)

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
  let hasPlatformFeed = false

  for (const group of methodGroups) {
    if (stopOnFirstResult && found > 0) {
      break
    }

    const { method, methodHooks } = group

    if (hasPlatformFeed && (method !== 'html' || declaredEntries.length === 0)) {
      continue
    }

    // A platform handler knows its own feeds, not the others its page declares, such as the blog
    // beside a podcast.
    const entries = hasPlatformFeed ? declaredEntries : group.entries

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

    if (!stopOnFirstMethod || found === foundBefore) {
      continue
    }

    if (method !== 'platform') {
      break
    }

    hasPlatformFeed = true
  }

  // Candidates finish in any order, so the results follow the order the candidates were listed in.
  const results = recorded
    .sort((first, second) => first.entryIndex - second.entryIndex)
    .map((record) => record.result)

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
