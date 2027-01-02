---
title: "Reference: discoverFeeds"
---

# `discoverFeeds`

Discovers and validates feeds from a webpage.

## Signature

```typescript
function discoverFeeds(
  input: DiscoverInput,
  options?: DiscoverFeedsOptions<FeedResult>,
): Promise<Array<DiscoverResult<FeedResult>>>
```

## Parameters

### `input`

The URL to discover feeds from. Can be a string or an object:

```typescript
// String - URL to fetch and scan
discoverFeeds('https://example.com', options)

// Object - provide existing content/headers
discoverFeeds({
  url: 'https://example.com',
  content: htmlContent,     // Optional HTML content
  headers: responseHeaders, // Optional HTTP headers
}, options)
```

In an object, pass the final URL of the page, as `response.url` gives it, since its links resolve against that URL.

A URL string with a feed or podcast scheme, such as `feed://`, `feed:https://` or `itpc://`, is fetched as the https URL it names.

### `options`

All options are optional. When not provided, sensible defaults are used.

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `methods` | `DiscoverMethodsConfig` | `['platform', 'html', 'headers', 'guess']` | Which methods to use |
| `fetchFn` | `FetchFn` | native fetch | Custom fetch function |
| `enrichFn` | [`DiscoverEnrichFn`](/reference/types#discoverenrichfn) | | Finds feeds that take a third-party API call to reach, such as a Simplecast show's. Off by default. See [Enriching Platform Feeds](/feeds/platform#enriching-platform-feeds) |
| `extractFn` | `DiscoverExtractFn` | feedsmith | Custom feed extraction function |
| `repairUrlFn` | `RepairUrlFn` | trousse `repairUrl` | Custom URL repair function, run before `resolveUrlFn` |
| `resolveUrlFn` | `ResolveUrlFn` | resolve relative | Custom URL resolution function |
| `matchUrlFn` | `MatchUrlFn` | | URL platform handlers match, see [Platform Matching](/customization/url-resolution#platform-matching) |
| `stopOnFirstMethod` | `boolean` | `false` | Stop after the first method that finds a valid result |
| `stopOnFirstResult` | `boolean` | `false` | Stop after first valid feed |
| `concurrency` | `number` | `3` | Max parallel validations |
| `maxUris` | `number` | `50` | Max total candidate URIs to fetch across all methods. Guesses with [`onlyIfNoneFound`](/feeds/guess#only-when-nothing-was-found) have a limit of their own |
| `includeInvalid` | `boolean` | `false` | Include invalid results |
| `onProgress` | `DiscoverOnProgressFn` | | Progress callback |
| `onStep` | `DiscoverOnStepFn` | | Called when each stage of discovery starts and ends |
| `onError` | `DiscoverOnErrorFn` | | Called when the input URL is refused or fetching the input fails. [`DiscoverOnErrorFn`](/reference/types#discoveronerrorfn) lists everything it reports |

## Return Value

Returns a promise that resolves to an array of results:

```typescript
// Valid result
{
  url: 'https://example.com/feed.xml',
  isValid: true,
  format: 'rss',         // 'rss' | 'atom' | 'json' | 'rdf'
  title: 'Example Blog',
  description: 'A blog about examples',
  siteUrl: 'https://example.com/',
  method: 'guess',       // 'platform' | 'html' | 'headers' | 'guess'
}

// Invalid result (when includeInvalid: true)
{
  url: 'https://example.com/not-a-feed',
  isValid: false,
  error: Error, // Only set when the request or the extractor threw
  method: 'guess',
}
```

Each feed URL appears once. When several candidates lead to the same feed, for example `/feed` and `/rss` both redirecting to `/feed/`, only the first is kept, so the result comes from the earliest method that found it. The same applies to invalid results with `includeInvalid`. See [Redirects](/customization/data-fetching#redirects) for the URL a redirected result gets.

The `method` field indicates which discovery method produced the result. Results from the [Platform method](/feeds/platform) also include a [`hint`](/feeds/platform#hints) that identifies the type of feed.

## Examples

### Basic Usage

```typescript
import { discoverFeeds } from 'feedscout'

// Simple usage - all methods enabled by default
const feeds = await discoverFeeds('https://example.com')

// Or specify which methods to use
const feeds = await discoverFeeds('https://example.com', {
  methods: ['html', 'headers', 'guess'],
})
```

### With Custom Options

```typescript
const feeds = await discoverFeeds('https://example.com', {
  methods: {
    html: {
      anchorLabels: ['rss', 'feed'],
    },
    guess: {
      uris: ['/feed', '/rss.xml'],
    },
  },
  concurrency: 3,
  stopOnFirstResult: true,
})
```

### With Existing Content

```typescript
const response = await fetch('https://example.com')

const feeds = await discoverFeeds(
  {
    url: response.url,
    content: await response.text(),
    headers: response.headers,
  },
  { methods: ['html', 'headers'] },
)
```

### With Progress Tracking

```typescript
const feeds = await discoverFeeds('https://example.com', {
  methods: ['html', 'guess'],
  onProgress: ({ tested, total, found, current }) => {
    console.log(`[${tested}/${total}] ${current} (${found} found)`)
  },
})
```

### With Custom HTTP Client

```typescript
import type { FetchFn } from 'feedscout'

const myCustomFetch: FetchFn = async (url, options) => {
  const response = await fetch(url, options)

  return {
    headers: response.headers,
    body: await response.text(),
    url: response.url,
    status: response.status,
  }
}

const feeds = await discoverFeeds('https://example.com', {
  methods: ['html', 'guess'],
  fetchFn: myCustomFetch,
})
```

See [Customize Data Fetching](/customization/data-fetching) for examples with Axios, Got, Ky, and more.
