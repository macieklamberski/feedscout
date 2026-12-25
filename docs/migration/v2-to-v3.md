---
title: Migrate from 2.x to 3.x
---

# Migrate from 2.x to 3.x

This guide covers all breaking changes when upgrading from Feedscout 2.x to 3.x. Each breaking change is detailed with specific upgrade steps and examples.

> [!IMPORTANT]
> Version 3.x requires Node.js 22 or later, and feedsmith 3.1.0 or later as its peer dependency.

## Installation

Update your package to the latest 3.x version:

```bash
npm install feedscout@latest feedsmith@latest
```

## Migration Checklist

Use this checklist to ensure a complete migration:

- Upgrade to Node.js 22 or later
- Upgrade feedsmith to 3.1.0 or later
- Change custom platform handlers that read `content`, `headers` or `fetchFn` to destructure them from the context object with a `= {}` default
- Remove `guessExclusionRegex` from custom platform handlers
- Replace `definePlatformFeeds` and the `PlatformFeed*` types with a handler written by hand
- Remove imports of the removed platform handlers
- Rename `DiscoverFetchFn`, `DiscoverFetchFnOptions` and `DiscoverFetchFnResponse` to `FetchFn`, `FetchFnOptions` and `FetchFnResponse`
- Pass `repairUrlFn: (url) => url` if your custom `resolveUrlFn` repairs URLs on its own
- Expect a discovered URL to be dropped when `resolveUrlFn` returns `undefined` for it

## Breaking Changes

### Platform Handlers Receive a Context Object

The `match` and `resolve` methods of `PlatformHandler` take the page URL and one context object, in place of positional arguments. `PlatformMatchContext` holds `content` and `headers`. `PlatformResolveContext` adds `fetchFn`. Both types are exported from `feedscout/platform`.

A handler that reads only the URL keeps working. A handler that reads `content`, `headers` or `fetchFn` has to destructure them from the context with a default, `(url, { content, headers } = {}) =>`, since the context is optional. Code that calls a handler directly with no page keeps working unchanged, and passes the fields it has as an object when it has a page.

The context also carries a new `resolveUrlFn` field, which repairs and resolves a link the handler reads from the page with the caller's [URL hooks](/customization/url-resolution).

#### Before (2.x)
```typescript
import type { PlatformHandler } from 'feedscout/platform'

const contentHandler: PlatformHandler = {
  match: (url) => new URL(url).hostname === 'example.com',
  resolve: (url, content, headers, fetchFn) => {
    if (!content) {
      return []
    }

    // …
  },
}

contentHandler.resolve('https://example.com/user')
```

#### After (3.x)
```typescript
import type { PlatformHandler } from 'feedscout/platform'

const contentHandler: PlatformHandler = {
  match: (url) => new URL(url).hostname === 'example.com',
  resolve: (url, { content } = {}) => {
    if (!content) {
      return []
    }

    // …
  },
}

contentHandler.resolve('https://example.com/user')
```

#### Migration Steps
1. Replace the positional `content`, `headers` and `fetchFn` parameters of `match` and `resolve` with fields of the second argument, destructured with a `= {}` default
2. Pass an object with the fields you have when calling `match` or `resolve` directly with a page, and nothing when you have no page
3. Treat every context field as optional, since the Platform method first calls `match` with the URL alone

### `guessExclusionRegex` Removed

The deprecated `guessExclusionRegex` field has been removed from `PlatformHandler`. It has been ignored since 2.3.0, because a handler claims its own feeds through `getFeedHint`, so discovery output does not change. A handler that still sets it fails to type-check.

#### Before (2.x)
```typescript
const profileHandler: PlatformHandler = {
  match: (url) => new URL(url).hostname === 'example.com',
  resolve: (url) => [/* … */],
  guessExclusionRegex: /\/users\/[^/]+\/feed$/,
}
```

#### After (3.x)
```typescript
const profileHandler: PlatformHandler = {
  match: (url) => new URL(url).hostname === 'example.com',
  resolve: (url) => [/* … */],
  getFeedHint: (url) => {
    // …
  },
}
```

#### Migration Steps
1. Delete `guessExclusionRegex` from custom handlers
2. Declare the handler's feeds with `getFeedHint`, as in [Declaring Feeds](/feeds/platform#declaring-feeds), so the Guess method drops guessed copies of them

### `definePlatformFeeds` Removed

`feedscout/platform` no longer exports `definePlatformFeeds`, nor the types `PlatformFeedParams`, `PlatformFeedTable`, `PlatformFeedTableOptions` and `PlatformFeedTemplate` that described its table. A custom handler needs only `PlatformHandler`: `resolve` returns entries with their own hint, and `getFeedHint` checks a URL against the feeds the handler builds.

The table also gave a custom key no label, since its labels covered only the built-in handlers. A hint written by hand carries its own `label`.

#### Before (2.x)
```typescript
import { definePlatformFeeds, type PlatformHandler } from 'feedscout/platform'

const feeds = definePlatformFeeds(
  [{ key: 'example:posts', template: 'https://{host}/{username}/feed.rss' }],
  { hosts: ['example.com'] },
)

const exampleHandler: PlatformHandler = {
  match: (url) => new URL(url).hostname === 'example.com',
  resolve: (url) => {
    const [username] = new URL(url).pathname.split('/').filter(Boolean)

    return [feeds.forUrl(url)?.getFeedEntry('example:posts', { username })]
  },
  getFeedHint: feeds.getFeedHint,
}
```

#### After (3.x)
```typescript
import type { PlatformHandler } from 'feedscout/platform'

const hint = { key: 'example:posts', label: 'Posts', format: 'rss' } as const

const exampleHandler: PlatformHandler = {
  match: (url) => new URL(url).hostname === 'example.com',
  resolve: (url) => {
    const { origin, pathname } = new URL(url)
    const [username] = pathname.split('/').filter(Boolean)

    return username ? [{ uri: `${origin}/${username}/feed.rss`, hint }] : []
  },
  getFeedHint: (url) => {
    const { hostname, pathname } = new URL(url)

    if (hostname === 'example.com' && /^\/[^/]+\/feed\.rss$/.test(pathname)) {
      return hint
    }
  },
}
```

#### Migration Steps
1. Build each feed URL in `resolve` and return it as an entry with a `hint` that holds `key`, `label` and, when known, `format`
2. Replace `getFeedHint: feeds.getFeedHint` with a function that checks the host and path of the URL, as in [Declaring Feeds](/feeds/platform#declaring-feeds)
3. Remove imports of `definePlatformFeeds` and the `PlatformFeed*` types

### Platform Handlers Removed

These handlers are gone from the default handlers and from `feedscout/platform`:

| Handler | Reason |
|---|---|
| `confluenceHandler` | Its dashboard feed is a form each site fills in differently, not a feed every Confluence site shares |
| `exportersIndiaHandler`, `placementIndiaHandler`, `realEstateIndiaHandler`, `tourTravelWorldHandler` | One vendor's catalog template, whose listing feeds the pages already link |
| `haleyJobsHandler`, `talentsoftHandler`, `ymCareersHandler` | Job board products, whose feeds are job ads |

A site on one of them still gets the feeds its pages link, through the HTML method. A feed that only the handler built, such as a job board's job feed, is no longer found. An import of a removed handler fails to resolve.

#### Before (2.x)
```typescript
import { confluenceHandler, youtubeHandler } from 'feedscout/platform'

const feeds = await discoverFeeds(url, {
  methods: {
    platform: {
      handlers: [confluenceHandler, youtubeHandler],
    },
  },
})
```

#### After (3.x)
```typescript
import { youtubeHandler } from 'feedscout/platform'

const feeds = await discoverFeeds(url, {
  methods: {
    platform: {
      handlers: [youtubeHandler],
    },
  },
})
```

#### Migration Steps
1. Remove the removed handlers from your imports and handler lists
2. If you depend on a feed only one of them built, write a [custom handler](/feeds/platform#creating-custom-handlers) for it

### `DiscoverFetchFn` Types Removed

The deprecated `DiscoverFetchFn`, `DiscoverFetchFnOptions` and `DiscoverFetchFnResponse` types have been removed. Use the types they pointed at.

| Before (2.x) | After (3.x) |
|---|---|
| `DiscoverFetchFn` | `FetchFn` |
| `DiscoverFetchFnOptions` | `FetchFnOptions` |
| `DiscoverFetchFnResponse` | `FetchFnResponse` |

`FetchFnResponse` has no `statusText` field, so a response object typed with it drops `statusText`. Feedscout does not read it.

#### Before (2.x)
```typescript
import type { DiscoverFetchFn } from 'feedscout'

const fetchFn: DiscoverFetchFn = async (url, options) => {
  // …
}
```

#### After (3.x)
```typescript
import type { FetchFn } from 'feedscout'

const fetchFn: FetchFn = async (url, options) => {
  // …
}
```

#### Migration Steps
1. Rename the imported types as in the table above
2. Remove `statusText` from response objects typed with `FetchFnResponse`

### Default URL Repairs Run Before a Custom `resolveUrlFn`

In 2.x a custom `resolveUrlFn` replaced the default resolver, and with it the repairs the default made, such as decoding HTML entities and fixing a malformed scheme. 3.x splits the two steps: the default repairs run first, and `resolveUrlFn` gets the repaired URL. The new `repairUrlFn` option replaces the repairs. Calls that pass no `resolveUrlFn` are not affected. A custom `resolveUrlFn` now also resolves the `siteUrl` of feed results, which 2.x resolved with the default resolver whatever you passed.

A resolver that repairs URLs on its own, such as `resolveUrl` from trousse 3, now repairs a URL that is already repaired, and decodes its entities twice. Pass `repairUrlFn: (url) => url` to keep the 2.x behavior for it. trousse 4 splits its `resolveUrl` into `repairUrl` and a `resolveUrl` that repairs nothing, and those two are the 3.x defaults.

#### Before (2.x)
```typescript
import { discoverFeeds } from 'feedscout'
// trousse 3: resolveUrl repairs and resolves
import { resolveUrl } from 'trousse'

const feeds = await discoverFeeds('https://example.com', {
  resolveUrlFn: resolveUrl,
})
```

#### After (3.x)
```typescript
import { discoverFeeds } from 'feedscout'
// trousse 3: resolveUrl repairs and resolves
import { resolveUrl } from 'trousse'

// Turn the default repairs off, since resolveUrl repairs on its own
const feeds = await discoverFeeds('https://example.com', {
  repairUrlFn: (url) => url,
  resolveUrlFn: resolveUrl,
})
```

#### Migration Steps
1. Check whether your custom `resolveUrlFn` repairs URLs on its own
2. If it does, pass `repairUrlFn: (url) => url`, or move the repairs into `repairUrlFn`
3. If you passed trousse's `resolveUrl` with nothing added, remove `resolveUrlFn`, since the defaults already do the same

### URLs That Resolve to Nothing Are Dropped

A discovered URL is dropped when `resolveUrlFn` returns `undefined` for it. In 2.x, Feedscout kept such a URL as discovered, often as a relative link that could not be fetched. This applies to every discovery function, `discoverHubs` included.

A hook that throws is reported to `onError`, and each of the two hooks falls back on its own. When `repairUrlFn` throws, the URL as discovered goes on to `resolveUrlFn`. When `resolveUrlFn` throws, the URL is kept only when it is already an absolute `http` or `https` URL, so a relative link is dropped. In 2.x, a URL whose `resolveUrlFn` threw was kept as discovered, relative or not.

The same holds for the links a platform handler reads from the page. In 3.x they go through your `repairUrlFn` and `resolveUrlFn` too, where in 2.x the built-in handlers resolved them with the defaults.

When the `rel="self"` link of a hub document resolves to nothing, `discoverHubs` returns no hubs for that document, since their topic is unknown.

#### Before (2.x)
```typescript
import { discoverFeeds } from 'feedscout'

const feeds = await discoverFeeds('https://example.com', {
  includeInvalid: true,
  resolveUrlFn: (url, baseUrl) => (url.startsWith('http') ? url : undefined),
})
// A <link href="/feed.xml"> comes back as an invalid result for "/feed.xml"
```

#### After (3.x)
```typescript
import { discoverFeeds } from 'feedscout'

const feeds = await discoverFeeds('https://example.com', {
  includeInvalid: true,
  resolveUrlFn: (url, baseUrl) => (url.startsWith('http') ? url : undefined),
})
// A <link href="/feed.xml"> is not fetched and not returned
```

#### Migration Steps
1. Return a resolved absolute URL from your `resolveUrlFn` for every link you want to keep
2. Remove code that resolved relative URLs left in the results, since none are returned anymore

See [URL Resolution](/customization/url-resolution) for how the hooks work together.
