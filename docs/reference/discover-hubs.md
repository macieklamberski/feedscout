---
title: "Reference: discoverHubs"
---

# `discoverHubs`

Discovers WebSub hubs from a feed or webpage.

## Signature

```typescript
function discoverHubs(
  input: DiscoverInput,
  options?: DiscoverHubsOptions,
): Promise<Array<HubResult>>
```

## Parameters

### `input`

The URL to discover hubs from. Can be a string or an object:

```typescript
// String - URL to fetch and scan
discoverHubs('https://example.com/feed.xml')

// Object - provide existing content/headers
discoverHubs({
  url: 'https://example.com/feed.xml',
  content: feedContent,
  headers: responseHeaders,
})
```

In an object, pass the final URL of the page, as `response.url` gives it, since its links resolve against that URL.

A URL string with a feed or podcast scheme, such as `feed://`, `feed:https://` or `itpc://`, is fetched as the https URL it names.

### `options`

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `methods` | `DiscoverHubsMethodsConfig` | all | Methods to use |
| `fetchFn` | `FetchFn` | native fetch | Custom fetch function |
| `repairUrlFn` | `RepairUrlFn` | trousse `repairUrl` | Custom URL repair, run before `resolveUrlFn` |
| `resolveUrlFn` | `ResolveUrlFn` | resolve relative | Custom URL resolution |
| `matchUrlFn` | `MatchUrlFn` | | URL hubs and topics compare by, see [Comparing URLs](/customization/url-resolution#comparing-urls) |
| `onError` | `DiscoverOnErrorFn` | | Called when the input URL is refused, fetching the input fails, or `repairUrlFn`, `resolveUrlFn` or `matchUrlFn` throws |

#### `methods`

Array of discovery methods to use:

```typescript
type DiscoverHubsMethodsConfig = Array<'headers' | 'html' | 'feed'>
```

- `headers`: Parse HTTP `Link` headers for `rel="hub"`.
- `feed`: Extract hub links from feed content (Atom, RSS, JSON Feed).
- `html`: Scan for `<link rel="hub">` elements.

## Return Value

Returns a promise that resolves to an array of hub results:

```typescript
type HubResult = {
  hub: string   // Hub URL to subscribe to
  topic: string // Feed URL the hub serves updates for
}
```

Example result:

```typescript
{
  hub: 'https://pubsubhubbub.appspot.com/',
  topic: 'https://example.com/feed.xml',
}
```

## Examples

### Basic Usage

```typescript
import { discoverHubs } from 'feedscout'

const hubs = await discoverHubs('https://example.com/feed.xml')
```

### With Specific Methods

```typescript
const hubs = await discoverHubs('https://example.com/feed.xml', {
  methods: ['headers', 'feed'],
})
```

### With Existing Content

```typescript
const response = await fetch('https://example.com/feed.xml')
const content = await response.text()

const hubs = await discoverHubs(
  {
    url: response.url,
    content,
    headers: response.headers,
  },
  {
    methods: ['headers', 'feed'],
  },
)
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

const hubs = await discoverHubs('https://example.com/feed.xml', {
  methods: ['headers', 'feed'],
  fetchFn: myCustomFetch,
})
```

See [Customize Data Fetching](/customization/data-fetching) for examples with Axios, Got, Ky, and more.

### With Custom URL Resolution

```typescript
import type { ResolveUrlFn } from 'feedscout'

const resolveUrl: ResolveUrlFn = (url, baseUrl) => {
  const resolved = new URL(url, baseUrl)
  resolved.protocol = 'https:'
  return resolved.href
}

const hubs = await discoverHubs('https://example.com/feed.xml', {
  resolveUrlFn: resolveUrl,
})
```

See [Customize URL Resolution](/customization/url-resolution) for more examples.

