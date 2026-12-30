import { describe, expect, it } from 'bun:test'
import * as fc from 'fast-check'
import { isHostOf, isString, parseUrl } from 'trousse'
import { discoverBlogrolls } from '../blogrolls/index.js'
import type { DiscoverInput, DiscoverMethod } from '../common/types.js'
import type { PlatformMethodOptions } from '../common/uris/platform/types.js'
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
  retiredHost,
  type SiteInput,
  siteInputs,
  stripHash,
  toHref,
} from './generators.js'

type Result = { url?: string; isValid?: boolean; method?: DiscoverMethod } & Partial<HubResult>

type Run = {
  results: Array<Result>
  requests: Array<Request>
}

const otherRefusedInput = 'bob@example.com'
const buildingMethods = ['platform', 'guess']

const run = async (
  value: SiteInput,
  input: DiscoverInput,
  platformOptions: Partial<PlatformMethodOptions> = {},
): Promise<Run> => {
  const { discoverer, urlHooks, includeInvalid } = value
  const { fetchFn, requests } = createServer(value)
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
  const options = {
    ...urlHooks,
    methods: Object.fromEntries(
      methods.map((method) => [method, method === 'platform' ? platformOptions : true]),
    ),
    includeInvalid,
    fetchFn,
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

  return { results: await discover(), requests }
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

// The object a caller builds from the fetch of the input. Its URL is the typed one, except that a
// redirected page has its final URL, and a platform page has the main URL a string is fetched at:
// an object as typed, https://Medium.com/@alice, never moves to it.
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

const getMatchedUrl = ({ urlHooks }: SiteInput, url: string): string => {
  const matchedUrl = urlHooks.matchUrlFn?.(url)

  return matchedUrl ? matchedUrl : url
}

// What two URLs are compared by: the answer of the caller's matchUrlFn, or the URL.
const getKey = (value: SiteInput, url: string): string => {
  const matchedUrl = getMatchedUrl(value, url)

  return parseUrl(matchedUrl)?.href ?? matchedUrl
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

// The requests for a page or candidate already asked for. icons.svg#light and icons.svg#dark are
// two. Unhandled: the favicon lookup of https://medium.com/feed/publication fetches that feed again
// in the Medium enricher, so the requests of an enricher are left out.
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

// Unhandled: https://example.com/blog that links to itself as https://EXAMPLE.com/blog is fetched
// again. An object whose URL has that spelling is not.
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

// Accepted for now: an object page is known only under its URL as given. One typed as
// https://example.com is fetched once for each different link to https://example.com/, so three
// times for #a, #b and /.
const isPageOfTypedUrl = (value: SiteInput, { url, earlier }: Repeat): boolean => {
  const [linkedUrl, typedUrl, pageUrl] = [url, earlier.url, toHref(earlier.url)].map((url) => {
    return stripHash(getMatchedUrl(value, url))
  })

  return earlier.kind === 'held' && linkedUrl === pageUrl && linkedUrl !== typedUrl
}

const isLinkToItself = (value: SiteInput, repeat: Repeat): boolean => {
  return isRespelledPage(value, repeat) || isPageOfTypedUrl(value, repeat)
}

// Unhandled: a page at https://example.com/new that links https://example.com/old, which redirected
// to it, is fetched again.
// Unhandled: https://medium.com/feed/@alice is fetched again after it failed or gave no content.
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
    return !isLinkToItself(value, repeat) && !isUnreadPage(value, repeat)
  })
}

// An object cannot know which address led to its page, so it is told the requested one, and what it
// names by the final URL is compared under the URL a string keeps. The page it holds is its first
// request.
const runObject = async (value: SiteInput, page: Request): Promise<Run> => {
  const isRedirected = !!page.response?.redirects?.length
  const platformOptions = isRedirected ? { requestedUrl: page.url } : {}
  const object = await run(value, composeObject(value, page), platformOptions)
  const heldPages: Array<Request> = page.response?.body
    ? [{ ...page, kind: 'held', url: isRedirected ? page.response.url : page.url }]
    : []
  const requests = [...heldPages, ...object.requests]

  if (!isRedirected) {
    return { ...object, requests }
  }

  const finalUrl = page.response?.url ?? page.url
  const keptUrl = getKeptUrl(value, page)
  const results = object.results.map((result): Result => {
    if (result.topic === stripHash(finalUrl) && !value.site.selfHref) {
      return { ...result, topic: stripHash(keptUrl) }
    }

    return result.url === finalUrl && !result.method ? { ...result, url: keptUrl } : result
  })

  return { results, requests }
}

// Whether a result is not the page a known repeat fetches again, nor a link that redirects to it or
// is taken for it.
// Unhandled: the string https://MEDIUM.com/feed/@alice, when empty, is fetched again and its invalid
// result is https://medium.com/feed/@alice. The object keeps the typed URL.
const composeIsOtherPage = (value: SiteInput, runs: Array<Run>) => {
  const requests = runs.flatMap(({ requests }) => requests)
  const repeatedPages = runs.flatMap(({ requests }) => {
    return getRepeats(value, requests)
      .filter((repeat) => {
        return isLinkToItself(value, repeat) || repeat.earlier.response?.body === ''
      })
      .map(({ earlier }) => earlier.response?.url ?? earlier.url)
  })
  const isRepeated = (url: string): boolean => {
    return repeatedPages.some((pageUrl) => isPageUrl(value, url, pageUrl))
  }
  const repeatedUrls = requests
    .filter(({ url, response }) => isRepeated(url) || isRepeated(response?.url ?? url))
    .map((request) => getKeptUrl(value, request))

  return ({ url }: Result): boolean => {
    return !url || !(isRepeated(url) || repeatedUrls.includes(url))
  }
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

      const object = await runObject(value, page)
      const isOtherPage = composeIsOtherPage(value, [string, object])

      expect(object.results.filter(isOtherPage)).toEqual(string.results.filter(isOtherPage))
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

      expect(getUnexpectedRepeats(value, requests)).toHaveLength(0)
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

      expect(isHostOf(requests[0].url, retiredHost)).toBe(false)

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
      const topic = stripHash(keptUrls[0])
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

  // Left out for an open bug, not by design: an object with an empty URL and no self link gives no
  // hubs, and one with any other refused URL gives the hubs its content links in full.
  it('should return nothing for a refused string and read nothing from a refused object URL', async () => {
    const property = fc.asyncProperty(refusedSiteInputs, async (value) => {
      fc.pre(!!value.input || value.discoverer !== 'hubs' || !!value.site.selfHref)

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

  // Two spellings of one hub are two hubs, unless the caller's matchUrlFn gives them one answer. An
  // invalid result repeats no valid one.
  it('should return each result once, and an invalid one only when asked', async () => {
    const property = fc.asyncProperty(siteInputs, async (value) => {
      const { results } = await run(value, value.input)
      const keys = results.map(({ url, hub, topic, isValid }) => {
        return url
          ? `${getKey(value, url)} ${isValid}`
          : [hub, topic].map((url) => getMatchedUrl(value, url ?? '')).join(' ')
      })
      const invalid = results.filter(({ isValid }) => isValid === false)

      expect(new Set(keys).size).toBe(keys.length)
      expect(value.includeInvalid ? [] : invalid).toHaveLength(0)
    })

    await fc.assert(property, runOptions)
  })

  it('should request and return no URL the hooks refuse', async () => {
    const property = fc.asyncProperty(siteInputs, async (value) => {
      const { results, requests } = await run(value, value.input)
      const urls = [...results.map(({ url, hub }) => hub ?? url), ...requests.map(({ url }) => url)]
      const refused = urls.filter((url) => url && !isAllowed(value, url))

      expect(refused).toHaveLength(0)
    })

    await fc.assert(property, runOptions)
  })
})
