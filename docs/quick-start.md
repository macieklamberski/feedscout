---
title: Quick Start
---

# Quick Start

This guide will get you up and running with Feedscout in just a few minutes.

## Installation

Feedscout works in both Node and modern browsers as an ES module.

Install the package using your preferred package manager:

::: code-group

```bash [npm]
npm install feedscout
```

```bash [yarn]
yarn add feedscout
```

```bash [pnpm]
pnpm add feedscout
```

```bash [bun]
bun add feedscout
```

:::

## Discover Feeds

```typescript
import { discoverFeeds } from 'feedscout'

const feeds = await discoverFeeds('https://example.com')

// [{
//   url: 'https://example.com/feed.xml',
//   isValid: true,
//   format: 'rss',
//   title: 'Example Blog',
//   description: 'A blog about examples',
//   siteUrl: 'https://example.com/',
//   method: 'html',
// }]
```

By default, all discovery methods are used (platform, html, headers, guess). You can customize which methods to use:

```typescript
const feeds = await discoverFeeds('https://example.com', {
  methods: ['html', 'headers'],
})
```

### Discover Platform Feeds

For YouTube, GitHub, Mastodon, and 260+ other platforms, Feedscout can generate feed URLs directly from the page URL:

```typescript
const feeds = await discoverFeeds('https://www.youtube.com/@mkbhd', {
  methods: ['platform'],
})

// [
//   {
//     url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCBJycsmduvYEL83R_U4JriQ',
//     isValid: true,
//     format: 'atom',
//     title: 'Marques Brownlee',
//     siteUrl: 'https://www.youtube.com/channel/UCBJycsmduvYEL83R_U4JriQ',
//     method: 'platform',
//     hint: { key: 'youtube:all', label: 'All uploads' },
//   },
//   ...one result for each other variant that has a valid feed, like videos and shorts.
// ]
```

### Using Existing Feed Content

If you already have the HTML content and/or headers, pass them directly to avoid an extra fetch:

```html
<html>
  <head>
    <link rel="alternate" type="application/rss+xml" href="/feed.xml" />
  </head>
  <body>
    <a href="/rss">RSS Feed</a>
  </body>
</html>
```

```typescript
const feeds = await discoverFeeds(
  { url: 'https://example.com', content: html },
  { methods: ['html'] },
)

// [
//   {
//     url: 'https://example.com/feed.xml',
//     isValid: true,
//     format: 'rss',
//     title: 'Example Blog',
//     description: 'A blog about examples',
//     siteUrl: 'https://example.com/',
//     method: 'html',
//   },
//   {
//     url: 'https://example.com/rss',
//     isValid: true,
//     format: 'rss',
//     title: 'Example Blog',
//     description: 'A blog about examples',
//     siteUrl: 'https://example.com/',
//     method: 'html',
//   },
// ]
```

Or with HTTP headers:

```http
Link: </feed.xml>; rel="alternate"; type="application/rss+xml"
```

```typescript
const feeds = await discoverFeeds(
  { url: 'https://example.com', headers },
  { methods: ['headers'] },
)

// [{
//   url: 'https://example.com/feed.xml',
//   isValid: true,
//   format: 'rss',
//   title: 'Example Blog',
//   description: 'A blog about examples',
//   siteUrl: 'https://example.com/',
//   method: 'headers',
// }]
```

## Discover Blogrolls

```typescript
import { discoverBlogrolls } from 'feedscout'

const blogrolls = await discoverBlogrolls('https://example.com')

// [{
//   url: 'https://example.com/blogroll.opml',
//   isValid: true,
//   title: 'My Blogroll',
//   method: 'html',
// }]
```

### Using Existing Blogroll Content

The same [existing content pattern](#using-existing-feed-content) works here: pass `{ url, content, headers }` to avoid extra fetches.

## Discover Favicons

```typescript
import { discoverFavicons } from 'feedscout'

const favicons = await discoverFavicons('https://example.com')

// [{
//   url: 'https://example.com/apple-touch-icon.png',
//   isValid: true,
//   method: 'html',
// }]
```

The same [existing content pattern](#using-existing-feed-content) works here: pass `{ url, content, headers }` to avoid extra fetches.

## Discover WebSub Hubs

```typescript
import { discoverHubs } from 'feedscout'

const hubs = await discoverHubs('https://example.com/feed.xml')

// [{
//   hub: 'https://pubsubhubbub.appspot.com/',
//   topic: 'https://example.com/feed.xml',
// }]
```

The same [existing content pattern](#using-existing-feed-content) works here: pass `{ url, content, headers }` to avoid extra fetches.

## Next Steps

- Learn about [feed discovery](/feeds) in detail.
- Run discovery from a terminal with the [CLI](/cli).
- Discover [Blogrolls](/other/blogrolls), [Favicons](/other/favicons), and [WebSub Hubs](/other/hubs).
- Use different HTTP clients with [Customize Data Fetching](/customization/data-fetching).
- See the full [API Reference](/reference).
