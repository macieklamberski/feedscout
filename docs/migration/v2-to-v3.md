---
title: Migrate from 2.x to 3.x
---

# Migrate from 2.x to 3.x

This guide covers all breaking changes when upgrading from Feedscout 2.x to 3.x. Each breaking change is detailed with specific upgrade steps and examples.

> [!IMPORTANT]
> Version 3.x requires Node.js 22 or later.

## Installation

Update your package to the latest 3.x version:

```bash
npm install feedscout@latest
```

## Migration Checklist

Use this checklist to ensure a complete migration:

- Upgrade to Node.js 22 or later
- Change custom platform handlers that read `content`, `headers`, `fetchFn` or `resolveUrlFn` to destructure them from the context object with a `= {}` default
- Remove `guessExclusionRegex` from custom platform handlers
- Rename `DiscoverFetchFn`, `DiscoverFetchFnOptions` and `DiscoverFetchFnResponse` to `FetchFn`, `FetchFnOptions` and `FetchFnResponse`
- Pass `repairUrlFn: (url) => url` if your custom `resolveUrlFn` repairs URLs on its own
- Expect a discovered URL to be dropped when `resolveUrlFn` returns `undefined` for it

## Breaking Changes

### Platform Handlers Receive a Context Object

The `match` and `resolve` methods of `PlatformHandler` take the page URL and one context object, in place of positional arguments. `PlatformMatchContext` holds `content`, `headers` and `resolveUrlFn`. `PlatformResolveContext` adds `fetchFn`. Both types are exported from `feedscout/platform`.

A handler that reads only the URL keeps working. A handler that reads `content`, `headers`, `fetchFn` or `resolveUrlFn` has to destructure them from the context with a default, `(url, { content, headers } = {}) =>`, since the context is optional. Code that calls a handler directly with no page keeps working unchanged, and passes the fields it has as an object when it has a page.

#### Before (2.x)
```typescript
import type { PlatformHandler } from 'feedscout/platform'

const contentHandler: PlatformHandler = {
  match: (url) => new URL(url).hostname === 'example.com',
  resolve: (url, content, headers, fetchFn, resolveUrlFn) => {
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
  resolve: (url, { content, resolveUrlFn } = {}) => {
    if (!content) {
      return []
    }

    // …
  },
}

contentHandler.resolve('https://example.com/user')
```

#### Migration Steps
1. Replace the positional `content`, `headers`, `fetchFn` and `resolveUrlFn` parameters of `match` and `resolve` with fields of the second argument, destructured with a `= {}` default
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

The default URL repairs now run whenever `repairUrlFn` is not given. In 2.x, passing `resolveUrlFn` alone turned them off. Calls that pass no `resolveUrlFn` are not affected.

A resolver that repairs URLs on its own, such as one built on trousse 3's `resolveUrl`, would now decode entities twice. Pass `repairUrlFn: (url) => url` to keep the 2.x behavior for it.

#### Before (2.x)
```typescript
import { discoverFeeds } from 'feedscout'
import { resolveUrl } from 'trousse'

// The default repairs are off, resolveUrl repairs on its own
const feeds = await discoverFeeds('https://example.com', {
  resolveUrlFn: resolveUrl,
})
```

#### After (3.x)
```typescript
import { discoverFeeds } from 'feedscout'
import { resolveUrl } from 'trousse'

// Turn the default repairs off explicitly
const feeds = await discoverFeeds('https://example.com', {
  repairUrlFn: (url) => url,
  resolveUrlFn: resolveUrl,
})
```

#### Migration Steps
1. Check whether your custom `resolveUrlFn` repairs URLs on its own
2. If it does, pass `repairUrlFn: (url) => url`
3. If you passed `repairUrlFn: repairUrl` only to keep the default repairs, you can remove it

### URLs That Resolve to Nothing Are Dropped

A discovered URL is dropped when `resolveUrlFn` returns `undefined` for it. In 2.x, Feedscout kept such a URL as discovered, often as a relative link that could not be fetched. This applies to every discovery function, `discoverHubs` included.

A `resolveUrlFn` or `repairUrlFn` that throws counts as one that returned its input unchanged. The error is reported to `onError`, and the URL is kept only when it is already an absolute `http` or `https` URL. A relative link whose resolver throws is dropped.

The same holds for the links a platform handler reads from the page. In 2.x a hook that threw on such a link dropped it, with no report to `onError`.

When the `rel="self"` link of a hub document resolves to nothing, `discoverHubs` returns no hubs for that document, since their topic is unknown.

#### Before (2.x)
```typescript
import { discoverFeeds } from 'feedscout'

const feeds = await discoverFeeds('https://example.com', {
  resolveUrlFn: (url, baseUrl) => (url.startsWith('http') ? url : undefined),
})
// A <link href="/feed.xml"> is returned as "/feed.xml"
```

#### After (3.x)
```typescript
import { discoverFeeds } from 'feedscout'

const feeds = await discoverFeeds('https://example.com', {
  resolveUrlFn: (url, baseUrl) => (url.startsWith('http') ? url : undefined),
})
// A <link href="/feed.xml"> is not returned
```

#### Migration Steps
1. Return a resolved absolute URL from your `resolveUrlFn` for every link you want to keep
2. Remove code that resolved relative URLs left in the results, since none are returned anymore

See [URL Resolution](/customization/url-resolution) for how the hooks work together.
