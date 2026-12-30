---
title: "Reference: discoverFavicons"
---

# `discoverFavicons`

Discovers favicon URLs from a webpage or feed.

## Signature

```typescript
function discoverFavicons(
  input: DiscoverInput,
  options?: DiscoverOptions<FaviconResult>,
): Promise<Array<DiscoverResult<FaviconResult>>>
```

## Parameters

### `input`

The URL to discover favicons from. Can be a string or an object:

```typescript
// String - URL to fetch and scan
discoverFavicons('https://example.com', options)

// Object - provide existing content/headers
discoverFavicons({
  url: 'https://example.com',
  content: htmlContent,
  headers: responseHeaders,
}, options)
```

In an object, pass the final URL of the page, as `response.url` gives it, since its links resolve against that URL.

A URL string with a feed or podcast scheme, such as `feed://`, `feed:https://` or `itpc://`, is fetched as the https URL it names.

### `options`

All options are optional. When not provided, sensible defaults are used.

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `methods` | `DiscoverMethodsConfig` | `['platform', 'feed', 'html', 'headers', 'guess']` | Which methods to use |
| `fetchFn` | `FetchFn` | native fetch | Custom fetch function |
| `enrichFn` | [`DiscoverEnrichFn`](/reference/types#discoverenrichfn) \| `false` | built-in enrichers | Finds icons that take an extra request to reach. See [Enriching Platform Icons](/other/favicons#enriching-platform-icons) |
| `extractFn` | `DiscoverExtractFn` | image check | Custom extraction function |
| `repairUrlFn` | `RepairUrlFn` | trousse `repairUrl` | Custom URL repair function, run before `resolveUrlFn` |
| `resolveUrlFn` | `ResolveUrlFn` | resolve relative | Custom URL resolution function |
| `matchUrlFn` | `MatchUrlFn` | | URL platform handlers match, see [Platform Matching](/customization/url-resolution#platform-matching) |
| `resolveSiteUrlFn` | `DiscoverResolveSiteUrlFn` | site link from feed | Resolves the site URL to scan when the input is a feed |
| `stopOnFirstMethod` | `boolean` | `false` | Stop after the first method that finds a valid result |
| `stopOnFirstResult` | `boolean` | `false` | Stop after first valid favicon |
| `concurrency` | `number` | `3` | Max parallel validations |
| `maxUris` | `number` | `50` | Max total candidate URIs to fetch across all methods. Guesses with [`onlyIfNoneFound`](/feeds/guess#only-when-nothing-was-found) have a limit of their own |
| `includeInvalid` | `boolean` | `false` | Include invalid results |
| `onProgress` | `DiscoverOnProgressFn` | | Progress callback |
| `onStep` | `DiscoverOnStepFn` | | Called when each stage of discovery starts and ends |
| `onError` | `DiscoverOnErrorFn` | | Called when the input URL is refused, or fetching the input or the site URL fails. [`DiscoverOnErrorFn`](/reference/types#discoveronerrorfn) lists everything it reports |

## Return Value

Returns a promise that resolves to an array of results:

```typescript
// Valid result
{
  url: 'https://example.com/favicon.ico',
  isValid: true,
  method: 'html',
}

// Invalid result (when includeInvalid: true)
{
  url: 'https://example.com/missing.png',
  isValid: false,
  error: Error, // Only set when the request or the extractor threw
  method: 'guess',
}
```

Each favicon URL appears once. When several candidates lead to the same favicon, for example `/favicon.ico` and `/favicon.png` both redirecting to one image, only the first is kept. The same applies to invalid results with `includeInvalid`. See [Redirects](/customization/data-fetching#redirects) for the URL a redirected result gets.

## Examples

### Basic Usage

```typescript
import { discoverFavicons } from 'feedscout'

// Simple usage - all methods enabled by default
const favicons = await discoverFavicons('https://example.com')

// Or specify which methods to use
const favicons = await discoverFavicons('https://example.com', {
  methods: ['html', 'headers', 'guess'],
})
```

### With Custom Options

```typescript
const favicons = await discoverFavicons('https://example.com', {
  methods: {
    guess: {
      uris: ['/favicon.ico', '/icon.svg'],
    },
  },
  stopOnFirstResult: true,
})
```
