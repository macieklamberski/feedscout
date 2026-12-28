---
title: "Reference: Working with TypeScript"
---

# Working with TypeScript

Feedscout is written in TypeScript and exports comprehensive type definitions.

## Type Imports

Import types alongside functions:

```typescript
import type {
  DiscoverInput,
  DiscoverMethod,
  DiscoverOptions,
  DiscoverResult,
  DiscoverProgress,
  DiscoverUriHint,
} from 'feedscout'

import { discoverFeeds } from 'feedscout'
```

## Working with Results

### Type Narrowing

Use `isValid` to narrow the result type:

```typescript
const feeds = await discoverFeeds(url, {
  methods: ['html', 'guess'],
  includeInvalid: true,
})

for (const feed of feeds) {
  if (feed.isValid) {
    // TypeScript knows these properties exist
    console.log(feed.format)      // 'rss' | 'atom' | 'json' | 'rdf' | 'json-ld'
    console.log(feed.title)       // string | undefined
    console.log(feed.description) // string | undefined
    console.log(feed.siteUrl)     // string | undefined
    console.log(feed.method)      // DiscoverMethod | undefined
    console.log(feed.hint)        // DiscoverUriHint | undefined
  } else {
    // TypeScript knows this is an invalid result
    console.log(feed.error)  // unknown
    console.log(feed.method) // DiscoverMethod | undefined
    console.log(feed.hint)   // DiscoverUriHint | undefined
  }
}
```

### Feed Result Type

Valid feed results have these properties:

```typescript
type FeedResult = {
  format: 'rss' | 'atom' | 'json' | 'rdf' | 'json-ld'
  title?: string
  description?: string
  siteUrl?: string
}
```

### Blogroll Result Type

Valid blogroll results have these properties:

```typescript
type BlogrollResult = {
  title?: string
}
```

## Generic Options

The `DiscoverOptions` type is generic to support custom extractors:

```typescript
import type { DiscoverOptions } from 'feedscout'
import type { FeedResult } from 'feedscout/feeds'

// Default usage with FeedResult
const options: DiscoverOptions<FeedResult> = {
  methods: ['html', 'guess'],
}

// Custom extractor with different result type
type CustomResult = {
  customField: string
}

const customOptions: DiscoverOptions<CustomResult> = {
  methods: ['html'],
  extractFn: async ({ url, content }) => {
    return {
      url,
      isValid: true,
      customField: 'value',
    }
  },
}
```

## Method Options

Each discovery method accepts options inline:

```typescript
const feeds = await discoverFeeds(url, {
  methods: {
    html: {
      anchorLabels: ['rss', 'feed'],
      anchorUris: ['/feed', '/rss'],
    },
    guess: {
      uris: ['/feed', '/rss.xml'],
    },
  },
})
```

## Fetch Function Type

Custom fetch functions must match `FetchFn`:

```typescript
import type { FetchFn } from 'feedscout'

const customFetch: FetchFn = async (url, options) => {
  const response = await myClient.request(url, options)

  return {
    url: response.url,
    status: response.status,
    headers: new Headers(response.headers),
    body: response.data,
  }
}
```

## Progress Callback Type

The progress callback receives `DiscoverProgress`:

```typescript
import type { DiscoverOnProgressFn, DiscoverProgress } from 'feedscout'

const onProgress: DiscoverOnProgressFn = (progress: DiscoverProgress) => {
  console.log(`${progress.tested}/${progress.total}`)
}
```

## Export Paths

Types are available from multiple export paths:

```typescript
// Main types
import type {
  DiscoverResult,
  DiscoverMethod,
  DiscoverOptions,
  DiscoverUriHint,
} from 'feedscout'

// Feed-specific types
import type { FeedResult } from 'feedscout/feeds'

// Blogroll-specific types
import type { BlogrollResult } from 'feedscout/blogrolls'

// Favicon-specific types
import type { FaviconResult } from 'feedscout/favicons'

// Hub-specific types
import type { HubResult, DiscoverHubsOptions } from 'feedscout/hubs'

// Platform handler types
import type {
  PlatformHandler,
  PlatformMatchContext,
  PlatformResolveContext,
} from 'feedscout/platform'
```
