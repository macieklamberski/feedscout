import { describe, expect, it } from 'bun:test'
import * as fc from 'fast-check'
import { isString, parseUrl } from 'trousse'
import { discoverBlogrolls } from '../blogrolls/index.js'
import type { DiscoverErrorContext, DiscoverInput, DiscoverMethod } from '../common/types.js'
import type { PlatformHandler, PlatformMethodOptions } from '../common/uris/platform/types.js'
import { discoverFavicons } from '../favicons/index.js'
import { discoverFeeds } from '../feeds/index.js'
import { discoverHubs } from '../hubs/discover/index.js'
import type { DiscoverHubsMethodsConfig, HubResult } from '../hubs/discover/types.js'
import { runOptions } from './constants.js'
import {
  composeAnswer,
  createServer,
  isAllowed,
  type Request,
  refusedSiteInputs,
  type SiteInput,
  siteInputs,
  stripHash,
  toHref,
} from './generators.js'

type Result = { url?: string; method?: DiscoverMethod } & Partial<HubResult>

type Run = {
  results: Array<Result>
  errors: Array<DiscoverErrorContext>
  requests: Array<Request>
}

type RunOptions = {
  isThrowing?: boolean // Whether every callback that reads the input page throws
  platform?: Partial<PlatformMethodOptions>
}

const otherRefusedInput = 'bob@example.com'
const buildingMethods = ['platform', 'guess']

const fail = (): never => {
  throw new Error('Callback failed')
}

const failingHandler: PlatformHandler = { match: () => true, resolve: fail }
const failingCallbacks = {
  extractFn: fail,
  resolveSiteUrlFn: fail,
}

const run = async (
  value: SiteInput,
  input: DiscoverInput,
  { isThrowing, platform = {} }: RunOptions = {},
): Promise<Run> => {
  const { discoverer, urlHooks, includeInvalid } = value
  const { fetchFn, requests } = createServer(value)
  const errors: Array<DiscoverErrorContext> = []
  // A method left without its content or headers throws, as the docs say.
  const methods = value.methods.filter((method) => {
    switch (method) {
      case 'feed':
      case 'html':
        return isString(input) || input.content !== undefined
      case 'headers':
        return isString(input) || input.headers !== undefined
      default:
        return true
    }
  })
  const platformOptions = isThrowing ? { ...platform, handlers: [failingHandler] } : platform
  const options = {
    ...urlHooks,
    ...(isThrowing ? failingCallbacks : {}),
    methods: Object.fromEntries(
      methods.map((method) => [method, method === 'platform' ? platformOptions : true]),
    ),
    includeInvalid,
    fetchFn,
    onError: (_error: unknown, context: DiscoverErrorContext) => {
      errors.push(context)
    },
  }
  const discover = async (): Promise<Array<Result>> => {
    switch (discoverer) {
      case 'feeds':
        return await discoverFeeds(input, options)
      case 'favicons':
        return await discoverFavicons(input, options)
      case 'blogrolls':
        return await discoverBlogrolls(input, options)
      case 'hubs':
        return await discoverHubs(input, {
          ...options,
          methods: methods as DiscoverHubsMethodsConfig,
        })
    }
  }

  return { results: await discover(), errors, requests }
}

// The URL a result gets, per the Redirects section of the docs: the one before the first temporary
// redirect, or the final one.
const getKeptUrl = (value: SiteInput, { url, response }: Request): string => {
  // A redirect to a URL the hooks refuse is a failed fetch.
  if (!response?.redirects?.length || !isAllowed(value, response.url)) {
    return url
  }

  const temporary = response.redirects.find(({ status }) => ![301, 308].includes(status))
  const keptUrl = temporary?.url ?? response.url

  if (!isAllowed(value, keptUrl)) {
    return response.url
  }

  return keptUrl.includes('#') ? keptUrl : `${keptUrl}${parseUrl(url)?.hash ?? ''}`
}

// The object a caller builds from the fetch of the input. Its URL is the typed one, with two
// exceptions the docs name: a redirected page has its final URL, and an old platform address, which
// is rewritten for a string alone, has the address the string is fetched at.
const composeObject = (value: SiteInput, { url, response }: Request) => {
  if (!response) {
    return { url: value.isPlatformPage ? url : value.input }
  }

  const isRedirected = !!response.redirects?.length
  const typedUrl = value.isPlatformPage ? url : value.input
  const { body, headers, status } = response
  // The site a feed names is read with every method, so its object keeps the empty headers.
  const hasHeaders = [...headers].length > 0 || body.includes('<rss')

  return {
    url: isRedirected ? response.url : typedUrl,
    content: body || undefined,
    headers: hasHeaders ? headers : undefined,
    status,
  }
}

// An object cannot know which address led to its page, so it is told the requested one, and what it
// names by the final URL is compared under the URL a string keeps.
const runObject = async (
  value: SiteInput,
  page: Request,
  options: RunOptions = {},
): Promise<Run> => {
  const platform = page.response?.redirects?.length ? { requestedUrl: page.url } : {}
  const object = await run(value, composeObject(value, page), { ...options, platform })
  const finalUrl = page.response?.url ?? page.url
  const keptUrl = getKeptUrl(value, page)

  if (!page.response?.redirects?.length) {
    return object
  }

  const results = object.results.map((result): Result => {
    if (result.topic === stripHash(finalUrl) && !value.site.selfHref) {
      return { ...result, topic: stripHash(toHref(keptUrl)) }
    }

    return result.url === finalUrl && !result.method ? { ...result, url: keptUrl } : result
  })

  return { ...object, results }
}

// What two URLs are compared by: the answer of the caller's matchUrlFn, or the URL.
const getKey = ({ urlHooks }: SiteInput, url: string): string => {
  const matchedUrl = urlHooks.matchUrlFn?.(url)
  const key = matchedUrl ? matchedUrl : url

  return parseUrl(key)?.href ?? key
}

// Whether a URL leads to the page, whatever its # part.
const isPageUrl = (value: SiteInput, url: string, pageUrl: string): boolean => {
  const pageHref = toHref(pageUrl)

  return (
    stripHash(toHref(url)) === stripHash(pageHref) ||
    stripHash(getKey(value, url)) === stripHash(getKey(value, pageHref))
  )
}

type Repeat = { url: string; earlier: Request }

// The requests for a page or a candidate discovery already asked for. Candidates that differ after
// the # are two, as icons.svg#light and icons.svg#dark are two icons.
// Left out for an open bug, not by design: the feed a favicon enricher fetches, which can be the
// input itself, as https://medium.com/feed/publication.
const getRepeats = (value: SiteInput, requests: Array<Request>): Array<Repeat> => {
  const asked = requests.filter(({ kind }) => kind !== 'enricher')

  return asked.flatMap(({ url }, index) => {
    const earlier = asked.slice(0, index).findLast((request) => {
      if (request.kind === 'candidate') {
        return getKey(value, url) === getKey(value, request.url)
      }

      return [request.url, request.response?.url ?? request.url].some((pageUrl) => {
        return isPageUrl(value, url, pageUrl)
      })
    })

    return earlier ? [{ url, earlier }] : []
  })
}

// Open bug, not by design: a page that links to itself as https://EXAMPLE.com/ is fetched again. An
// object whose URL has that spelling is not.
const isRespelledPage = ({ site, urlHooks }: SiteInput, { url, earlier }: Repeat): boolean => {
  const pageUrl = stripHash(url)

  if (earlier.kind === 'candidate' || pageUrl === stripHash(toHref(url))) {
    return false
  }

  if (earlier.kind === 'held' && pageUrl === stripHash(earlier.url)) {
    return false
  }

  return site.links.some(({ href }) => {
    return stripHash(urlHooks.repairUrlFn?.(href) ?? href) === pageUrl
  })
}

// Open bugs, not by design: a page is fetched again when it links to the address it was redirected
// from, and when Platform or Guess offers its address after a fetch that failed or gave no content.
const isUnreadPage = (value: SiteInput, { url, earlier }: Repeat): boolean => {
  if (earlier.kind === 'candidate') {
    return false
  }

  if (!earlier.response?.body) {
    return true
  }

  return !isPageUrl(value, url, earlier.response.url)
}

const getUnexpectedRepeats = (value: SiteInput, requests: Array<Request>): Array<Repeat> => {
  return getRepeats(value, requests).filter((repeat) => {
    return !isRespelledPage(value, repeat) && !isUnreadPage(value, repeat)
  })
}

// The links of every page discovery read, as they resolve: a full one as written, any other one
// against the page, or against its <base> outside a header. The # part of an <a> link is dropped.
const getResolvedLinks = ({ site }: SiteInput, requests: Array<Request>): Array<string> => {
  const resolveHref = (href: string, baseUrl: string): string => {
    return href.startsWith('https:') ? href : toHref(href, baseUrl)
  }

  return requests.flatMap(({ kind, response }, index) => {
    const isInput = index === 0

    if (!response || (!isInput && kind !== 'page')) {
      return []
    }

    const baseUrl = response.body.includes('<base')
      ? resolveHref(site.baseHref ?? '', response.url)
      : response.url

    return site.links.flatMap(({ href, place }) => {
      const url = resolveHref(href, place === 'header' ? response.url : baseUrl)

      return [url, stripHash(url)]
    })
  })
}

describe('discoverers on random sites', () => {
  // Left out: a redirect to a URL the hooks refuse, after which a string still tries the address it
  // asked for. An object only has the refused one.
  it('should return the same results for a string and an object', async () => {
    const property = fc.asyncProperty(siteInputs, async (value) => {
      const string = await run(value, value.input)
      const [page] = string.requests

      fc.pre(isAllowed(value, page.response?.url ?? page.url))

      // Left out for two open bugs, not by design: a string fetches a page again that links to itself
      // in another spelling, and an empty platform feed, which it then names by the final URL.
      const hasOpenBug = getRepeats(value, string.requests).some((repeat) => {
        const isEmptyInput = repeat.earlier === page && page.response?.body === ''

        return isEmptyInput || isRespelledPage(value, repeat)
      })

      fc.pre(!hasOpenBug)

      const object = await runObject(value, page)

      expect(object.results).toEqual(string.results)
    })

    await fc.assert(property, runOptions)
  })

  it('should fetch no page twice for a string', async () => {
    const property = fc.asyncProperty(siteInputs, async (value) => {
      const { requests } = await run(value, value.input)

      expect(getUnexpectedRepeats(value, requests)).toHaveLength(0)
    })

    await fc.assert(property, runOptions)
  })

  it('should fetch no page twice for an object, the page it holds included', async () => {
    const property = fc.asyncProperty(siteInputs, async (value) => {
      const [page] = (await run(value, value.input)).requests
      const { requests } = await runObject(value, page)
      const isRedirected = !!page.response?.redirects?.length
      const heldPage: Request = {
        ...page,
        kind: 'held',
        url: isRedirected && page.response ? page.response.url : page.url,
      }
      const readPages = page.response?.body ? [heldPage] : []
      const repeats = getUnexpectedRepeats(value, [...readPages, ...requests])

      expect(repeats).toHaveLength(0)
    })

    await fc.assert(property, runOptions)
  })

  // The default hooks, since a custom one can write a URL its own way.
  it('should return a URL nobody redirected as typed or as the page links it', async () => {
    const property = fc.asyncProperty(siteInputs, async (siteInput) => {
      const { matchUrlFn } = siteInput.urlHooks
      const value: SiteInput = {
        ...siteInput,
        urlHooks: { matchUrlFn },
      }
      const { results, requests } = await run(value, value.input)
      const links = getResolvedLinks(value, requests)
      const typedUrl = value.isPlatformPage ? requests[0].url : value.typedUrl
      const redirectedUrls = requests
        .filter(({ response }) => response?.redirects?.length)
        .map((request) => getKeptUrl(value, request))
      const respelled = results.filter(({ url, hub, method }) => {
        // These two build their URLs, and the next test covers them.
        if (buildingMethods.includes(method ?? '')) {
          return false
        }

        const writtenUrls = method || hub ? links : [typedUrl]

        return ![...writtenUrls, ...redirectedUrls].includes(hub ?? url ?? '')
      })

      expect(respelled).toHaveLength(0)
    })

    await fc.assert(property, runOptions)
  })

  // The topic of a hub is that URL without its # part, unless the site has a self link.
  it('should return the URL before the first temporary redirect', async () => {
    const property = fc.asyncProperty(siteInputs, async (value) => {
      const { results, requests } = await run(value, value.input)
      const keptUrls = requests.map((request) => getKeptUrl(value, request))
      const topic = stripHash(toHref(keptUrls[0]))
      const unknown = results.filter((result) => {
        if (result.url) {
          return !keptUrls.includes(result.url)
        }

        return !value.site.selfHref && result.topic !== topic
      })

      expect(unknown).toHaveLength(0)
    })

    await fc.assert(property, runOptions)
  })

  // Left out for an open bug, not by design: an object with an empty URL gives no hubs, and one with
  // any other refused URL gives the hubs its content links in full.
  it('should return nothing for a refused string and read nothing from a refused object URL', async () => {
    const property = fc.asyncProperty(refusedSiteInputs, async (value) => {
      fc.pre(!!value.input || value.discoverer !== 'hubs')

      const { body: content, headers } = composeAnswer(value, 'page')
      const string = await run(value, value.input)
      const object = await run(value, { url: value.input, content, headers })
      const otherObject = await run(value, { url: otherRefusedInput, content, headers })
      // A hub's topic is a name, so it is the refused URL as given.
      const results = object.results.map((result) => {
        return result.topic === stripHash(value.input)
          ? { ...result, topic: otherRefusedInput }
          : result
      })

      expect(string.results).toHaveLength(0)
      expect(results).toEqual(otherObject.results)
    })

    await fc.assert(property, runOptions)
  })

  // Hubs need no fetch, so the test above covers their links.
  it('should fetch the full links of an object with a refused URL', async () => {
    const property = fc.asyncProperty(refusedSiteInputs, async (siteInput) => {
      fc.pre(siteInput.discoverer !== 'hubs')

      const { resolveUrlFn } = siteInput.urlHooks
      const value: SiteInput = {
        ...siteInput,
        urlHooks: { resolveUrlFn },
        methods: ['html'],
      }
      const { body: content, headers } = composeAnswer(value, 'page')
      const { requests } = await run(value, { url: value.input, content, headers })
      const unreadLinks = value.site.links.filter(({ href, place }) => {
        return (
          href.startsWith('https:') &&
          place === 'link' &&
          isAllowed(value, href) &&
          !requests.some(({ url }) => toHref(url) === toHref(href))
        )
      })

      expect(unreadLinks).toHaveLength(0)
    })

    await fc.assert(property, runOptions)
  })

  // The only test that compares the URLs errors carry. A refused input is named as given.
  it('should name the input the same way in onError for a string and an object', async () => {
    const property = fc.asyncProperty(siteInputs, async (value) => {
      const string = await run(value, value.input, { isThrowing: true })
      const [page] = string.requests

      fc.pre(isAllowed(value, page.response?.url ?? page.url))

      const object = await runObject(value, page, { isThrowing: true })
      const isRedirected = !!page.response?.redirects?.length
      const objectErrors = object.errors.map((error) => {
        return isRedirected && error.url === page.response?.url
          ? { ...error, url: getKeptUrl(value, page) }
          : error
      })
      // A caller whose own fetch failed has no error to report here.
      const stringErrors = string.errors.filter(({ phase }) => {
        return !!page.response || phase !== 'fetchInput'
      })

      expect(objectErrors).toEqual(stringErrors)
    })
    const refusedProperty = fc.asyncProperty(refusedSiteInputs, async (value) => {
      // Left out for the open bug above: an object with an empty URL gives no hubs.
      fc.pre(!!value.input || value.discoverer !== 'hubs')

      const { body: content, headers } = composeAnswer(value, 'page')
      const string = await run(value, value.input)
      const object = await run(value, { url: value.input, content, headers })
      const expected: Array<DiscoverErrorContext> = [{ phase: 'fetchInput', url: value.input }]

      expect(string.errors).toEqual(expected)
      expect(object.errors).toEqual(expected)
    })

    await fc.assert(property, runOptions)
    await fc.assert(refusedProperty, runOptions)
  })
})
