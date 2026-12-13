---
title: "Customization: URL Resolution"
---

# Customize URL Resolution

Feedscout repairs each discovered URL with `repairUrlFn`, then resolves it with `resolveUrlFn`. Platform handlers recognize the page by the URL `matchUrlFn` gives them. You can replace any of the three.

## Default Behavior

By default, Feedscout resolves relative URLs against the base URL:

```typescript
// Base URL: https://example.com/blog/
// Discovered: /feed.xml
// Resolved: https://example.com/feed.xml

// Base URL: https://example.com/blog/
// Discovered: ../rss
// Resolved: https://example.com/rss
```

An absolute URL is kept as written, so `https://Example.com/feed` does not become `https://example.com/feed`.

Before that, the default `repairUrlFn`, trousse's `repairUrl`, repairs URLs a page often gets wrong:

```typescript
// HTML entities are decoded
// Discovered: /feed?format=rss&amp;lang=en
// Resolved: https://example.com/feed?format=rss&lang=en

// Feed and podcast schemes become https
// Discovered: feed://example.com/rss.xml
// Resolved: https://example.com/rss.xml

// Malformed http protocols are fixed
// Discovered: htp://example.com/feed.xml
// Resolved: http://example.com/feed.xml
```

An entity is decoded only with its trailing semicolon, so a query such as `?id=1&copy=2` stays as it is. A URL the default cannot parse is reported to `onError` and dropped.

## Custom Repair

Provide a `repairUrlFn` to change the repairs, or `(url) => url` to turn them off:

```typescript
import type { DiscoverRepairUrlFn } from 'feedscout'
import { repairUrl } from 'trousse'

const customRepair: DiscoverRepairUrlFn = (url, baseUrl) => {
  return repairUrl(url.replace('/feeds/legacy/', '/feeds/'), baseUrl)
}

const feeds = await discoverFeeds(url, {
  repairUrlFn: customRepair,
})
```

```typescript
type DiscoverRepairUrlFn = (url: string, baseUrl: string | undefined) => string
```

## Custom Resolution

Provide a `resolveUrlFn` to customize URL resolution. It receives the repaired URL, so it only has to resolve it:

```typescript
import type { DiscoverResolveUrlFn } from 'feedscout'

const customResolve: DiscoverResolveUrlFn = (url, baseUrl) => {
  // Resolve relative URLs
  const resolved = new URL(url, baseUrl).href

  // Remove tracking parameters
  const parsed = new URL(resolved)
  parsed.searchParams.delete('utm_source')
  parsed.searchParams.delete('utm_medium')
  parsed.searchParams.delete('utm_campaign')

  return parsed.href
}

const feeds = await discoverFeeds(url, {
  methods: ['html', 'guess'],
  resolveUrlFn: customResolve,
})

// Also works with discoverHubs
const hubs = await discoverHubs(url, {
  resolveUrlFn: customResolve,
})
```

## Interface

```typescript
type DiscoverResolveUrlFn = (url: string, baseUrl: string | undefined) => string | undefined
```

Return `undefined` when the URL cannot be resolved. Feedscout then drops the URL. A function that throws counts as one that returned its input: the error is reported to `onError`, so a malformed `href` on a page does not stop discovery, and the repaired URL goes on to the check below, which keeps it only when it is already absolute. A throw from `repairUrlFn` is reported the same way, under the `resolveUrlFn` phase, and the URL goes on to `resolveUrlFn` as discovered.

A result that is not an absolute `http` or `https` URL counts as no result. A `javascript:` or `mailto:` link is then dropped, since it cannot be fetched.

`repairUrlFn` and `resolveUrlFn` also read the links a platform handler takes from the page, and the site link of a feed, which becomes its `siteUrl`.

The default repairs run before a custom `resolveUrlFn` too. Pass `repairUrlFn: (url) => url` to turn them off for a resolver that repairs on its own, such as one built on trousse 3's `resolveUrl`, which would otherwise decode entities twice. The Guess method finds nothing on a page without an http origin, such as a saved `file:` page, since the URLs it builds start from that origin.

## Use Cases

### Removing Query Parameters

Strip unnecessary query parameters:

```typescript
const resolveUrl: DiscoverResolveUrlFn = (url, baseUrl) => {
  const resolved = new URL(url, baseUrl)

  // Keep only essential parameters
  const essentialParams = ['format', 'type']
  const params = new URLSearchParams()

  for (const key of essentialParams) {
    const value = resolved.searchParams.get(key)
    if (value) params.set(key, value)
  }

  resolved.search = params.toString()
  return resolved.href
}
```

### Forcing HTTPS

Upgrade HTTP URLs to HTTPS:

```typescript
const resolveUrl: DiscoverResolveUrlFn = (url, baseUrl) => {
  const resolved = new URL(url, baseUrl)
  resolved.protocol = 'https:'
  return resolved.href
}
```

### Removing Trailing Slashes

Remove trailing slashes from paths:

```typescript
const resolveUrl: DiscoverResolveUrlFn = (url, baseUrl) => {
  const resolved = new URL(url, baseUrl)
  resolved.pathname = resolved.pathname.replace(/\/+$/, '')
  return resolved.href
}
```

### Custom Domain Handling

Rewrite URLs for specific domains:

```typescript
const resolveUrl: DiscoverResolveUrlFn = (url, baseUrl) => {
  const resolved = new URL(url, baseUrl)

  // Use feeds subdomain for specific sites
  if (resolved.hostname === 'example.com') {
    resolved.hostname = 'feeds.example.com'
  }

  return resolved.href
}
```

## Platform Matching

Platform handlers recognize a page by its URL. `matchUrlFn` has no default, so without one they see the URL as discovered. Provide a `matchUrlFn` to change the URL they see. This one collapses repeated slashes in the path and trims whitespace around path segments and query values, so `https://example.com/r//programming` matches as `https://example.com/r/programming`:

```typescript
import { normalizeUrl, trimUrlValues } from 'trousse'

const feeds = await discoverFeeds(url, {
  matchUrlFn: (url) => trimUrlValues(normalizeUrl(url, { collapseSlashes: true })),
})
```

```typescript
type DiscoverMatchUrlFn = (url: string) => string
```

The URL `matchUrlFn` returns is only compared, never fetched. A handler recognizes its own feed URLs by it too, so a feed URL unwrapped in `matchUrlFn` is returned as that handler's feed. When `matchUrlFn` throws, the error is reported to `onError` under the `platformHandler` phase, and the URL is matched as discovered. `matchUrlFn` applies to `discoverFeeds` and `discoverFavicons`, the discoverers with the Platform method.

## Combining with Other Options

`repairUrlFn` and `resolveUrlFn` work with `discoverFeeds`, `discoverBlogrolls`, `discoverFavicons`, and `discoverHubs`:

```typescript
const feeds = await discoverFeeds(url, {
  methods: ['html', 'guess'],
  resolveUrlFn: customResolve,
  extractFn: customExtractor,
  concurrency: 3,
})

const hubs = await discoverHubs(url, {
  methods: ['headers', 'html'],
  resolveUrlFn: customResolve,
})
```
