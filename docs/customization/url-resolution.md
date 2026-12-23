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

An entity is decoded only with its trailing semicolon, so a query such as `?id=1&copy=2` stays as it is. A URL the default cannot parse is dropped.

## Custom Repair

Provide a `repairUrlFn` to change the repairs, or `(url) => url` to turn them off:

```typescript
import type { RepairUrlFn } from 'feedscout'
import { repairUrl } from 'trousse'

const customRepair: RepairUrlFn = (url, baseUrl) => {
  return repairUrl(url.replace('/feeds/legacy/', '/feeds/'), baseUrl)
}

const feeds = await discoverFeeds(url, {
  repairUrlFn: customRepair,
})
```

```typescript
type RepairUrlFn = (url: string, baseUrl?: string) => string
```

## Custom Resolution

Provide a `resolveUrlFn` to customize URL resolution. It receives the repaired URL and resolves it, nothing else: return the absolute URL, or `undefined` to drop it. This one drops links into a site's admin area:

```typescript
import type { ResolveUrlFn } from 'feedscout'
import { parseUrl, resolveUrl } from 'trousse'

const customResolve: ResolveUrlFn = (url, baseUrl) => {
  const resolved = resolveUrl(url, baseUrl)

  if (parseUrl(resolved)?.pathname.startsWith('/wp-admin/')) {
    return
  }

  return resolved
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

A resolver also reads every link a platform handler takes from the page, so a resolver that rewrites URLs changes which platform a page is recognized as. Cleaning and comparing have their own places, below.

## Interface

```typescript
type ResolveUrlFn = (url: string, baseUrl?: string) => string | undefined
```

Return `undefined` when the URL cannot be resolved. Feedscout then drops the URL. An empty URL names nothing, so the default resolution drops it too. A function that throws counts as one that returned its input: the error is reported to `onError`, discovery goes on, and the repaired URL goes to the check below, which keeps it only when it is already absolute. A throw from `repairUrlFn` is reported the same way, under the `resolveUrlFn` phase, and the URL goes on to `resolveUrlFn` as discovered. A repair that returns an empty string drops the URL.

A result that is not an absolute `http` or `https` URL counts as no result. A `javascript:` or `mailto:` link is then dropped, since it cannot be fetched.

`repairUrlFn` and `resolveUrlFn` also read the links a platform handler takes from the page, the image and API URLs a favicon handler reads, the links under a `<base href>`, the section links the Guess method follows, and the site link of a feed, which becomes its `siteUrl`.

A relative link in a feed, such as its site link, icon or hub, resolves against the `xml:base` of the feed's root element. A feed without one, or with one the two functions refuse, uses the feed URL.

`repairUrlFn` and `resolveUrlFn` also run on the URL you pass in, before Feedscout fetches it. `example.com/blog` and `//example.com/blog` are both fetched as `https://example.com/blog`. When `resolveUrlFn` drops the URL you pass in, nothing is fetched and the refusal is reported to `onError` under the `fetchInput` phase. An input object keeps its page: the absolute links in its content are still read, but no URL is built from the refused one. `resolveSiteUrlFn` runs with an empty `url` and with the refused one, and its answer counts only when both runs give the same. `discoverHubs` still names the refused URL as the topic when the page has no self link.

A URL the server answered with, such as the target of a redirect, is never repaired, and `resolveUrlFn` only decides whether it is allowed, since the server spelled it as it means it. A URL built on it keeps that spelling too: a feed link, a guess, a hub, the site page of a feed, an icon from an API and a request of a platform handler. Only the link itself is repaired, before it is joined. An icon from an enrich function you pass as `enrichFn`, one built with `createEnrichFaviconFn` included, is repaired like a link, since discovery does not see the answers of its requests. A redirect to a URL `resolveUrlFn` drops counts as a failed fetch.

A URL can go through `repairUrlFn` and `resolveUrlFn` more than once: when a method reads it from the page, and again before it is fetched. Write both so that a second run changes nothing. A function that adds a prefix or a parameter checks first that it is not there yet.

The default repairs run before a custom `resolveUrlFn` too. Pass `repairUrlFn: (url) => url` to turn them off. The Guess method finds nothing on a page without an http origin, such as a saved `file:` page, since the URLs it builds start from that origin.

## Use Cases

### Cleaning the Results

Clean the URLs Feedscout returns, such as stripping tracking parameters, on the results. A cleaned URL is one Feedscout never fetched, so it is yours to decide on:

```typescript
import { parseUrl } from 'trousse'

const trackingParams = ['utm_source', 'utm_medium', 'utm_campaign']

const stripTracking = (url: string): string => {
  const parsed = parseUrl(url)

  if (!parsed) {
    return url
  }

  for (const param of trackingParams) {
    parsed.searchParams.delete(param)
  }

  return parsed.href
}

const feeds = await discoverFeeds(url)
const cleanFeeds = feeds.map((feed) => ({ ...feed, url: stripTracking(feed.url) }))
```

### Comparing URLs

Two spellings of one feed, such as with and without a trailing slash, are told apart by `matchUrlFn`, not by rewriting them in `resolveUrlFn`. Feedscout then fetches them once and still fetches the URL as the page wrote it:

```typescript
import { normalizeUrl } from 'trousse'

const feeds = await discoverFeeds(url, {
  matchUrlFn: (url) => normalizeUrl(url, { stripTrailingSlash: true }),
})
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
type MatchUrlFn = (url: string) => string
```

The URL `matchUrlFn` returns is never fetched. A handler reads the page by it, so the feeds it builds start from that URL: a page URL unwrapped in `matchUrlFn` gives the feeds of the unwrapped page. A relative link on the page still resolves against the URL the page was fetched under. A handler recognizes its own feed URLs by it too, so a feed URL unwrapped in `matchUrlFn` is returned as that handler's feed, and a guessed URL a handler claims that way is dropped. Results compare by it as well: two URLs `matchUrlFn` gives as one are fetched once, two fetches that end at URLs it gives as one count as one result, and a link back to the page already read is skipped. A feed whose site link `matchUrlFn` gives as the feed's own URL names no site, so `discoverBlogrolls` and `discoverFavicons` scan the origin of the feed URL. When `matchUrlFn` throws, the error is reported to `onError` under the `platformHandler` phase, and the URL is matched as discovered. A URL it returns an empty string for is matched and compared as it is. `discoverFeeds`, `discoverBlogrolls`, `discoverFavicons` and `discoverHubs` compare their results by `matchUrlFn`: two hubs it gives as one, announced for topics it gives as one, are returned once, with the hub and topic URLs as found. Handlers see it only in `discoverFeeds` and `discoverFavicons`, the discoverers with the Platform method.

## Combining with Other Options

A custom `extractFn` that wraps the built-in feed extractor keeps your hooks for `siteUrl` when it builds the extractor with `createExtractFn(resolveUrlFn, repairUrlFn)`. Both are optional. A hook that throws there leaves the feed without a `siteUrl`, and the error is not reported, since the extractor has no `onError`. `defaultExtractFn` resolves `siteUrl` with the default hooks:

```typescript
import { createExtractFn } from 'feedscout/feeds'

const extractFeed = createExtractFn(customResolve)

const feeds = await discoverFeeds(url, {
  resolveUrlFn: customResolve,
  extractFn: async (input) => {
    const result = await extractFeed(input)

    // Skip feeds without a title.
    if (result.isValid && !result.title) {
      return { url: result.url, isValid: false }
    }

    return result
  },
})
```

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
