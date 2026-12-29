import * as fc from 'fast-check'
import { type FetchFnRedirect, isHostOf, isObject, isString, parseUrl } from 'trousse'
import { htmlAcceptHeader } from '../common/discover/utils.js'
import type {
  DiscoverMethod,
  FetchFn,
  FetchFnOptions,
  FetchFnResponse,
  MatchUrlFn,
  RepairUrlFn,
  ResolveUrlFn,
} from '../common/types.js'

export type Discoverer = 'feeds' | 'favicons' | 'blogrolls' | 'hubs'

// What the server does with one address. The target is what the discoverer looks for, a text is
// neither a page nor a feed, a broken page has status 500, and an address that is down throws.
type Answer =
  | 'target'
  | 'feed'
  | 'page'
  | 'text'
  | 'empty'
  | 'broken'
  | 'missing'
  | 'down'
  | { status: number; to: string }

type Link = {
  href: string
  place: 'link' | 'anchor' | 'header'
}

export type Site = {
  answers: Record<string, Answer> // By address without a # part. Any other address answers 404
  links: Array<Link> // The links of every page and feed
  baseHref?: string // The <base> of every page
  selfHref?: string // The self link of every page and feed
  siteHref: string // The site every feed names
  isHashDropped: boolean // Whether an answer names its URL without the # part, as native fetch does
}

type UrlHooks = {
  repairUrlFn?: RepairUrlFn
  resolveUrlFn?: ResolveUrlFn
  matchUrlFn?: MatchUrlFn
}

export type SiteInput = {
  discoverer: Discoverer
  site: Site
  input: string // The address as a person types it, as feed://EXAMPLE.com
  typedUrl: string // The URL in it, as https://EXAMPLE.com
  isPlatformPage: boolean // Whether a platform table may rewrite the string
  urlHooks: UrlHooks
  methods: Array<DiscoverMethod>
  includeInvalid: boolean
}

type Answered = Pick<FetchFnResponse, 'status' | 'headers'> & { body: string }

export type Request = {
  url: string
  kind: 'held' | 'page' | 'candidate' | 'enricher' // A held page is the one of an object input
  response?: Answered & Pick<FetchFnResponse, 'url' | 'redirects'>
}

type Server = { fetchFn: FetchFn; requests: Array<Request> }

const signedUrl = 'https://cdn.example.org/file?expires=300'
const origins = ['https://example.com', 'https://xn--mnchen-3ya.de']
const paths = ['/', '/blog', '/blog/', '/feed', '/feed?utm_source=post', '/caf%C3%A9%20b.xml']

export const retiredHost = 'podcasters.spotify.com'

const platforms = [
  {
    pages: ['https://medium.com/@alice', 'https://medium.com/m/signin'],
    feed: 'https://medium.com/feed/@alice',
  },
  {
    pages: ['https://www.reddit.com/r/typescript/', 'https://www.reddit.com/login'],
    feed: 'https://www.reddit.com/r/typescript/.rss',
  },
  {
    pages: ['https://alice.substack.com/', 'https://alice.substack.com/sign-in'],
    feed: 'https://alice.substack.com/feed',
  },
  {
    pages: ['https://github.com/alice/blog', 'https://github.com/login'],
    feed: 'https://github.com/alice/blog/releases.atom',
  },
  {
    // A favicon enricher reads the feed of a publication.
    pages: ['https://medium.com/publication'],
    feed: 'https://medium.com/feed/publication',
  },
  {
    // The first host is retired, and the second one replaced it.
    pages: [`https://${retiredHost}/pod/show/alice`, 'https://creators.spotify.com/pod/show/alice'],
    feed: 'https://anchor.fm/s/1a2b3c4d/podcast/rss',
  },
]
const platformPages = platforms.flatMap(({ pages }) => pages)

const ownSites = origins.map((origin) => paths.map((path) => `${origin}${path}`))
const platformSites = platforms.map(({ pages, feed }) => [...pages, feed])

const inputPrefixes = ['https://', 'feed://', 'feed:https://', '//', '', '  https://']
const refusedInputs = ['', '   ', 'alice@example.com', 'file:///Users/alice/feed.xml']
const redirectStatuses = [301, 302, 303, 307, 308]
const maxRedirects = 20
const redirectError = 'Too many redirects'
const connectionError = 'Connection refused'

const originRegex = /^https:\/\/[^/]+/
const schemeRegex = /^https?:\/\//

const methodsByDiscoverer: Record<Discoverer, Array<DiscoverMethod>> = {
  feeds: ['platform', 'html', 'headers', 'guess'],
  favicons: ['platform', 'feed', 'html', 'headers', 'guess'],
  blogrolls: ['html', 'headers', 'guess'],
  hubs: ['feed', 'html', 'headers'],
}

const opml = `
  <opml version="2.0">
    <head><title>Blogroll</title></head>
    <body><outline text="Alice" xmlUrl="https://alice.example.org/feed" /></body>
  </opml>
`

// The URL as a URL parser writes it, which is how a fetch reports it.
export const toHref = (url: string, baseUrl?: string): string => {
  // biome-ignore lint/plugin/noBareNewUrl: The generators write nothing but URLs.
  return new URL(url, baseUrl).href
}

export const stripHash = (url: string): string => {
  return url.split('#')[0]
}

const spellUrl = (address: string): fc.Arbitrary<string> => {
  // biome-ignore lint/plugin/noBareNewUrl: The addresses are URLs.
  const { hostname, pathname, search } = new URL(address)
  const spelledPaths = [pathname, decodeURI(pathname)]

  if (pathname === '/') {
    spelledPaths.push('')
  }

  return fc
    .tuple(
      fc.constantFrom(hostname, hostname.toUpperCase()),
      fc.constantFrom('', ':443'),
      fc.constantFrom(...spelledPaths),
      fc.constantFrom('', '#top'),
    )
    .map(([host, port, path, hash]) => `https://${host}${port}${path}${search}${hash}`)
}

// A link in full, without its scheme, from the root or relative to the page. Half of them lead to
// the input.
const composeHref = (addresses: Array<string>, typedUrl: string): fc.Arbitrary<string> => {
  const inputAddress = stripHash(toHref(typedUrl))
  const address = fc.oneof(fc.constant(inputAddress), fc.constantFrom(...addresses))
  const fullUrl = address.chain(spellUrl)

  return fc.oneof(
    fc.constant(typedUrl),
    fullUrl,
    fullUrl.map((url) => url.replace('https:', '')),
    address.map((address) => address.replace(originRegex, '')),
    fc.constantFrom('', '#', '#feeds', 'feed'),
  )
}

const composeSite = (addresses: Array<string>, typedUrl: string): fc.Arbitrary<Site> => {
  const href = composeHref(addresses, typedUrl)
  const optionalHref = fc.option(href, { nil: undefined })
  const redirect = fc.record({
    status: fc.constantFrom(...redirectStatuses),
    to: fc.constantFrom(...addresses),
  })
  const answer: fc.Arbitrary<Answer> = fc.oneof(
    fc.constantFrom<Array<Answer>>('page', 'target', 'feed'),
    fc.constantFrom<Array<Answer>>('page', 'text', 'empty', 'broken', 'missing', 'down'),
    redirect,
  )
  const answers = fc.tuple(...addresses.map(() => answer)).map((answers) => {
    return Object.fromEntries(addresses.map((address, index) => [address, answers[index]]))
  })
  const link: fc.Arbitrary<Link> = fc.record({
    href,
    place: fc.constantFrom<Array<Link['place']>>('link', 'anchor', 'header'),
  })

  return fc.record({
    answers,
    links: fc.array(link, { minLength: 1, maxLength: 5 }),
    baseHref: optionalHref,
    selfHref: optionalHref,
    siteHref: href,
    isHashDropped: fc.boolean(),
  })
}

const composeResolveUrlFn = (refusedHost: string): ResolveUrlFn => {
  return (url, baseUrl) => {
    // biome-ignore lint/plugin/noUrlHookBypass: This is a caller's resolveUrlFn.
    const resolvedUrl = parseUrl(url, baseUrl)?.href

    return resolvedUrl && isHostOf(resolvedUrl, refusedHost) ? undefined : resolvedUrl
  }
}

const customUrlHooks: fc.Arbitrary<UrlHooks> = fc.record(
  {
    repairUrlFn: fc.constantFrom<Array<RepairUrlFn>>(
      (url) => url,
      (url) => url.trim().replaceAll(' ', '%20'),
    ),
    resolveUrlFn: fc
      .constantFrom('blocked.example.net', 'example.com', 'cdn.example.org')
      .map(composeResolveUrlFn),
    matchUrlFn: fc.constantFrom<Array<MatchUrlFn>>(
      (url) => url.split('?')[0],
      (url) => url.toLowerCase(),
      // No URL comes back from these three.
      (url) => url.replace(schemeRegex, ''),
      (url) => `key ${url}`,
      () => '',
    ),
  },
  { requiredKeys: [] },
)

const allInputs: fc.Arbitrary<SiteInput> = fc
  .tuple(
    fc.oneof(fc.constantFrom(...ownSites), fc.constantFrom(...platformSites)),
    fc.constantFrom<Array<Discoverer>>('feeds', 'feeds', 'favicons', 'blogrolls', 'hubs'),
  )
  .chain(([siteAddresses, discoverer]) => {
    const addresses = [...siteAddresses, signedUrl]
    const methods = methodsByDiscoverer[discoverer]
    const url = fc.constantFrom(...addresses).chain(spellUrl)

    return fc.tuple(url, fc.constantFrom(...inputPrefixes)).chain(([url, prefix]) => {
      // The default repair writes //EXAMPLE.com as https://example.com/.
      const typedUrl = prefix === '//' ? toHref(url) : url

      return fc.record({
        discoverer: fc.constant(discoverer),
        site: composeSite(addresses, typedUrl),
        input: fc.constant(url.replace('https://', prefix)),
        typedUrl: fc.constant(typedUrl),
        isPlatformPage: fc.constant(platformPages.includes(stripHash(toHref(url)))),
        urlHooks: fc.oneof(fc.constant({}), customUrlHooks),
        methods: fc.oneof(fc.constant(methods), fc.subarray(methods, { minLength: 1 })),
        includeInvalid: fc.boolean(),
      })
    })
  })

export const isAllowed = ({ urlHooks }: SiteInput, url: string): boolean => {
  return !urlHooks.resolveUrlFn || urlHooks.resolveUrlFn(url) !== undefined
}

export const siteInputs = allInputs.filter((value) => isAllowed(value, value.typedUrl))

// The same sites under an input that names no http address, or one on a host the hooks refuse.
export const refusedSiteInputs = allInputs.chain((value) => {
  // biome-ignore lint/plugin/noBareNewUrl: The typed URL is one the generators wrote.
  const resolveUrlFn = composeResolveUrlFn(new URL(value.typedUrl).hostname)
  const refused = refusedInputs.map((input) => ({ ...value, input }))

  return fc.constantFrom(...refused, { ...value, urlHooks: { ...value.urlHooks, resolveUrlFn } })
})

const escapeUrl = (url: string): string => {
  return url.replaceAll('&', '&amp;')
}

// Each discoverer reads its own word of the one rel.
const linkAttributes = 'rel="alternate icon blogroll hub" type="application/rss+xml"'

const composePage = ({ links, baseHref, selfHref }: Site): string => {
  const tags = links
    .filter(({ place }) => place !== 'header')
    .map(({ href, place }) => {
      return place === 'link'
        ? `<link ${linkAttributes} href="${escapeUrl(href)}">`
        : `<a href="${escapeUrl(href)}">RSS feed and blogroll</a>`
    })

  return `
    <html>
      ${isString(baseHref) ? `<base href="${escapeUrl(baseHref)}">` : ''}
      ${selfHref ? `<link rel="self" href="${escapeUrl(selfHref)}">` : ''}
      ${tags.join('')}
    </html>
  `
}

const composeFeed = ({ links, siteHref, selfHref }: Site): string => {
  const hubs = links.map(({ href }) => `<atom:link rel="hub" href="${escapeUrl(href)}" />`)

  return `
    <rss
      version="2.0"
      xmlns:atom="http://www.w3.org/2005/Atom"
      xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd"
    >
      <channel>
        <title>Blog</title>
        <link>${escapeUrl(siteHref)}</link>
        ${selfHref ? `<atom:link rel="self" href="${escapeUrl(selfHref)}" />` : ''}
        ${hubs.join('')}
        ${links[0] ? `<itunes:image href="${escapeUrl(links[0].href)}" />` : ''}
      </channel>
    </rss>
  `
}

const composePageHeaders = ({ links, selfHref }: Site): Headers => {
  const values = links
    .filter(({ place }) => place === 'header')
    .map(({ href }) => `<${href}>; ${linkAttributes.replace(' type', '; type')}`)

  if (selfHref) {
    values.push(`<${selfHref}>; rel="self"`)
  }

  return new Headers(values.length > 0 ? { link: values.join(', ') } : {})
}

const composeTarget = (discoverer: Discoverer, site: Site): string => {
  switch (discoverer) {
    case 'favicons':
      return '<svg></svg>'
    case 'blogrolls':
      return opml
    case 'feeds':
    case 'hubs':
      return composeFeed(site)
  }
}

export const composeAnswer = (
  { discoverer, site }: SiteInput,
  answer: Answer | undefined,
): Answered => {
  switch (answer) {
    case 'target':
      return { status: 200, headers: new Headers(), body: composeTarget(discoverer, site) }
    case 'feed':
      return { status: 200, headers: new Headers(), body: composeFeed(site) }
    case 'page':
      return { status: 200, headers: composePageHeaders(site), body: composePage(site) }
    case 'broken':
      return { status: 500, headers: composePageHeaders(site), body: composePage(site) }
    case 'text':
      return { status: 200, headers: new Headers(), body: 'Coming soon' }
    case 'empty':
      return { status: 200, headers: new Headers(), body: '' }
    default:
      return { status: 404, headers: new Headers(), body: 'Not found' }
  }
}

const getRequestKind = (options: FetchFnOptions | undefined): Request['kind'] => {
  const accept = options?.headers?.Accept

  // Only a favicon enricher asks without one.
  if (!accept) {
    return 'enricher'
  }

  return accept === htmlAcceptHeader ? 'page' : 'candidate'
}

// The site as a server. Its fetch reports a redirect as the default one does: each hop under the
// URL that was requested, and the final URL as a URL parser writes it.
export const createServer = (value: SiteInput): Server => {
  const { answers, isHashDropped } = value.site
  const requests: Array<Request> = []

  const fetchFn: FetchFn = (requestedUrl, options) => {
    const request: Request = { url: requestedUrl, kind: getRequestKind(options) }
    const redirects: Array<FetchFnRedirect> = []
    // biome-ignore lint/plugin/noBareNewUrl: Discovery requests nothing but URLs.
    const { hash } = new URL(requestedUrl)
    let url = requestedUrl
    let answer = answers[stripHash(toHref(url))]

    requests.push(request)

    while (isObject(answer)) {
      redirects.push({ url, status: answer.status })

      if (redirects.length > maxRedirects) {
        throw new TypeError(redirectError)
      }

      url = `${answer.to}${hash}`
      answer = answers[answer.to]
    }

    if (answer === 'down') {
      throw new TypeError(connectionError)
    }

    const finalUrl = isHashDropped ? stripHash(toHref(url)) : toHref(url)
    const response = { ...composeAnswer(value, answer), url: finalUrl, redirects }

    request.response = response

    return response
  }

  return { fetchFn, requests }
}
