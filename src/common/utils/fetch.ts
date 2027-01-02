import {
  type ComposedUrlHooks,
  createAcceptHeader,
  genericHtmlMimeTypes,
  getKeptUrl,
  htmlMimeTypes,
  isNonEmptyString,
  isObject,
  isPlainObject,
  isPresent,
  isString,
  t,
} from 'trousse'
import { defaultPlatforms } from 'urlatlas'
import locales from '../../locales.json' with { type: 'json' }
import type {
  DiscoverInput,
  DiscoverOnErrorFn,
  FetchedPage,
  FetchFn,
  FetchFnResponse,
} from '../types.js'
import { reportError } from './errors.js'
import { defaultHooks } from './links.js'

// A missing status means the body was supplied without a fetch.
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

    const { url: answeredUrl, headers, status } = response
    const body = await new Response(response.body).text()

    // The fields of a native Response are getters, which a spread leaves out.
    return { ...response, url: answeredUrl, headers, body, status }
  }
}

// A fetch function that runs the caller's hooks on the url of each request and of its answer. One
// they refuse is never requested, and a redirect to one counts as a failed fetch.
export const withUrlHooks = (fetchFn: FetchFn, hooks: ComposedUrlHooks): FetchFn => {
  return async (url, options) => {
    const requestUrl = hooks.resolveUrl(url)

    if (!requestUrl) {
      throw createRefusedUrlError(url)
    }

    const response = await fetchFn(requestUrl, options)
    const { url: answeredUrl, headers, body, status } = response
    // A cached or constructed Response has an empty url.
    const responseUrl = defaultHooks.unrepaired.resolveUrl(answeredUrl || requestUrl, requestUrl)

    // The caller's resolver decides whether the url is allowed, never how the server spells it.
    if (!responseUrl || !hooks.unrepaired.resolveUrl(responseUrl)) {
      throw createRefusedUrlError(answeredUrl)
    }

    // The four fields of a native Response are getters, which a spread leaves out.
    return { ...response, url: responseUrl, headers, body, status }
  }
}

export const createRefusedUrlError = (url: string): Error => {
  return new Error(t(locales.errors.refusedUrl, { url }))
}

export const htmlAcceptHeader = createAcceptHeader([...htmlMimeTypes, ...genericHtmlMimeTypes])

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
  const fetchResolved = withUrlHooks(fetchFn, { ...hooks, ...hooks.unrepaired })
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

// The status and URL ride in the cause, so an onError consumer can tell a 404 from a 500 without
// parsing the message.
export const createStatusError = (response: FetchFnResponse): Error => {
  return new Error(
    t(locales.errors.unexpectedStatus, { status: response.status, url: response.url }),
    {
      cause: {
        status: response.status,
        url: response.url,
      },
    },
  )
}

// A non-2xx response carries an error page, not the data an enricher asked for.
export const getResponseText = (response: FetchFnResponse): string => {
  if (!isSuccessfulStatus(response.status)) {
    throw createStatusError(response)
  }

  if (!isString(response.body)) {
    throw new Error(t(locales.errors.unexpectedStreamBody, { url: response.url }))
  }

  return response.body
}

// biome-ignore lint/suspicious/noExplicitAny: Matches JSON.parse return type.
export const parseResponseJson = (response: FetchFnResponse): any => {
  return JSON.parse(getResponseText(response))
}

const escapedSlashRegex = /~1/g
const escapedTildeRegex = /~0/g

// An RFC 6901 pointer names a JSON value by its path, with `~1` for `/` and `~0` for `~` in a
// segment, so `/images/avatar/src` reads `json.images.avatar.src`.
export const getPointerValue = (json: unknown, pointer: string): unknown => {
  if (!pointer) {
    return json
  }

  let value = json

  for (const segment of pointer.slice(1).split('/')) {
    if (!isPlainObject(value) && !Array.isArray(value)) {
      return
    }

    const name = segment.replace(escapedSlashRegex, '/').replace(escapedTildeRegex, '~')

    value = (value as Record<string, unknown>)[name]
  }

  return value
}

// A urlatlas `api` row lists its pointers in order, and the first that names a non-empty string
// holds the image.
export const getPointedUrl = (json: unknown, pointers: Array<string> = []): string | undefined => {
  for (const pointer of pointers) {
    const value = getPointerValue(json, pointer)

    if (isNonEmptyString(value)) {
      return value
    }
  }
}
