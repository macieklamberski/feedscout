---
title: Discover Favicons
---

# Discover Favicons

Feedscout can discover favicon URLs from webpages and feeds. Favicons are site icons used in browser tabs, bookmarks, and feed readers.

## Basic Usage

```typescript
import { discoverFavicons } from 'feedscout'

const favicons = await discoverFavicons('https://example.com')
```

Each result contains the favicon URL and validation status. A URL is valid when the response is 2xx and is an image, by its `Content-Type` or by its content. An answer with `Content-Length: 0` is not valid:

```typescript
{
  url: 'https://example.com/apple-touch-icon.png',
  isValid: true,
  method: 'html',
}
```

By default, all discovery methods are used (platform, feed, html, headers, guess). You can customize which methods to use:

```typescript
const favicons = await discoverFavicons('https://example.com', {
  methods: ['html', 'headers', 'guess'],
})
```

::: warning Untrusted SVG favicons
A favicon validated as an SVG is returned by URL only. Its contents are not sanitized. SVG files can carry active content (e.g. `<svg onload="...">`), so treat returned SVG favicon URLs as untrusted: render them as `<img src>` (which neutralizes scripts), not as inlined markup, or sanitize before use.
:::

## Discovery Methods

Favicons use the same discovery pipeline as feeds. See the [Feeds](/feeds) section for details on how each method works.

| Method | What It Looks For |
|--------|-------------------|
| Platform | Avatars/icons from known platforms (GitHub, Mastodon, Bluesky, etc.) |
| Feed | `<icon>` in Atom feeds, `itunes:image` podcast artwork in RSS and Atom feeds, `favicon`/`icon` in JSON Feeds |
| HTML | `<link>` tags with `rel="icon"`, `rel="shortcut"`, `rel="alternate icon"`, `rel="apple-touch-icon"` |
| Headers | `Link` headers with icon-related `rel` values |
| Guess | Common paths like `/favicon.ico`, `/apple-touch-icon.png` |

## Supported Platforms

The Platform method extracts avatars and icons directly from known platforms using their public APIs or URL conventions:

| Platform | What It Extracts | Method |
|----------|-----------------|--------|
| Ameblo | Blogger profile image | Page HTML |
| Are.na | User avatar, or the channel owner's avatar | Page HTML, or the public API through an [enricher](#enriching-platform-icons) |
| Behance | Profile avatar | Page HTML |
| BitChute | Channel image | Page HTML |
| Bluesky | Profile avatar | Public API, through an [enricher](#enriching-platform-icons) |
| BookWyrm | User avatar | Page HTML, or the user's actor JSON through an [enricher](#enriching-platform-icons) for shelf and other user pages |
| Dailymotion | User avatar, or the playlist owner's avatar | Public API, through an [enricher](#enriching-platform-icons) |
| Dev.to | Profile or organization image, also on article pages | Public API, through an [enricher](#enriching-platform-icons) |
| DeviantArt | User avatar | URL pattern |
| Exblog | Blog logo | Page HTML, or the blog's top page through an [enricher](#enriching-platform-icons) |
| Flickr | User buddyicon, also on favorites, albums, galleries and profile pages | Page HTML |
| Gitea (Codeberg, gitea.com, self-hosted) | User avatar | URL pattern, on a self-hosted Gitea or Forgejo instance once its window config or Gitea's session cookie marks the page |
| GitHub | User avatar | URL pattern |
| GitHub Gist | User avatar | URL pattern |
| GitLab | User or group avatar | Public API, through an [enricher](#enriching-platform-icons) |
| Goodreads | User avatar | Page HTML, or the user page through an [enricher](#enriching-platform-icons) |
| Habr | Hub icon, user avatar or company logo | Page HTML |
| Hatena Bookmark | User avatar | URL pattern, checked through an [enricher](#enriching-platform-icons) |
| Lemmy (self-hosted) | Community icon or user avatar | Page HTML, or the public API through an [enricher](#enriching-platform-icons) |
| Letterboxd | Member avatar | Page HTML, or the member's films page through an [enricher](#enriching-platform-icons) |
| Lobsters | User avatar | URL pattern |
| Mastodon | Profile avatar | Public API, through an [enricher](#enriching-platform-icons) |
| Medium | Profile avatar or publication icon, also on subdomains | Public feed, through an [enricher](#enriching-platform-icons) |
| Micro.blog | User avatar | URL pattern |
| MyAnimeList | User avatar | Page HTML, or the profile page through an [enricher](#enriching-platform-icons) for list and history pages |
| Naver Blog | Blog profile picture | Page HTML, and the mobile page through an [enricher](#enriching-platform-icons) for desktop blog pages and post pages |
| Nebula | Channel avatar | Page HTML, or the content API through an [enricher](#enriching-platform-icons) |
| note | User avatar, or the magazine or article owner's avatar | Page HTML, Public API through an [enricher](#enriching-platform-icons) |
| Observable | User avatar, or the collection or notebook owner's avatar | Public API, through an [enricher](#enriching-platform-icons) |
| Odysee | Channel avatar | Public API, through a deprecated [enricher](#enriching-platform-icons) not in the defaults |
| PeerTube (self-hosted) | Channel or account avatar | Page HTML, or the public API through an [enricher](#enriching-platform-icons) |
| Pinterest | Profile avatar | Page HTML, or the profile page through an [enricher](#enriching-platform-icons) for board and other user pages |
| Pixelfed (self-hosted) | Profile avatar | Page HTML, or the public API through an [enricher](#enriching-platform-icons) when the page has no avatar |
| Postype | Channel avatar | Page HTML, or the channel page through an [enricher](#enriching-platform-icons) for post pages and channel subdomains |
| Product Hunt | Product logo, or topic image cropped to a square | Page HTML |
| Reddit | Subreddit icon or user avatar | Public API, through a deprecated [enricher](#enriching-platform-icons) not in the defaults |
| SoundCloud | User avatar | Page HTML |
| SourceForge | Project icon | URL pattern |
| SourceHut | User avatar, or the owner's avatar on repository pages | Page HTML, the owner's page through an [enricher](#enriching-platform-icons) |
| Steam | Game icon or group avatar | Page HTML, or the public API through an [enricher](#enriching-platform-icons) |
| Togetter | User avatar | Page HTML |
| Tumblr | Blog avatar | URL pattern |
| Velog | User avatar | Page HTML, or the GraphQL API through an [enricher](#enriching-platform-icons) |
| YouTube | Channel avatar, also on watch, youtu.be and live pages | Page HTML |
| Zenn | Profile, publication or topic icon | Page HTML |

## Enriching Platform Icons

A platform handler reads only the page URL and the page content. On some platforms the icon takes an extra request to reach, such as a call to the platform's API. For those pages the handler returns a [`DiscoverRef`](/reference/types#discoverref) naming the platform and the account, and discovery hands each ref to `enrichFn`.

By default, `enrichFn` runs the built-in enrichers in `defaultFaviconEnrichers`, making their requests through discovery's `fetchFn`. Set `enrichFn: false` on the Platform method to make no extra request, in which case refs are dropped. List the other methods too, since a method that is not listed does not run:

```typescript
const favicons = await discoverFavicons(url, {
  methods: {
    platform: { enrichFn: false },
    feed: true,
    html: true,
    headers: true,
    guess: true,
  },
})
```

::: warning Deprecated
Odysee's avatar takes a POST to its API, which no urlatlas icons table describes. `odyseeHandler` is not in the default handlers and `odyseeEnricher` is not in `defaultFaviconEnrichers`. Pass the handler in `handlers` and the enricher to `createEnrichFaviconFn` to use them.
:::

::: warning Deprecated
Reddit answers 403 to an anonymous client of its about.json. `redditHandler` is not in the default handlers and `redditEnricher` is not in `defaultFaviconEnrichers`. Pass the handler in `handlers` and the enricher to `createEnrichFaviconFn` to use them.
:::

To pick the enrichers, build the function with `createEnrichFaviconFn` and the enrichers you want. Each built-in enricher is exported on its own, such as `mastodonEnricher`. A function you build this way makes its requests through the `fetchFn` you pass it, not discovery's, so pass the same one to both:

```typescript
import { createEnrichFaviconFn, mastodonEnricher } from 'feedscout/favicons'

const favicons = await discoverFavicons(url, {
  methods: {
    platform: {
      enrichFn: createEnrichFaviconFn({ enrichers: [mastodonEnricher], fetchFn: myCustomFetch }),
    },
    feed: true,
    html: true,
    headers: true,
    guess: true,
  },
  fetchFn: myCustomFetch,
})
```

The addresses it returns are validated like any other platform candidate. You can pass your own function too, for example one that answers from a cache:

```typescript
const favicons = await discoverFavicons(url, {
  methods: {
    platform: {
      enrichFn: (ref) => {
        return cache.get(`${ref.platform}:${ref.id}`)
      },
    },
    feed: true,
    html: true,
    headers: true,
    guess: true,
  },
})
```

## Extracting Icons from Feeds

When given a feed URL, favicon discovery can extract icons directly from the feed content. Atom feeds provide an `<icon>` element, podcast feeds in RSS or Atom provide their square `itunes:image` artwork, and JSON Feeds include `favicon` and `icon` fields. The RSS `<image>` element is not used, since it is a channel logo that is usually wide:

```typescript
// Pass a feed URL to extract its icon
const favicons = await discoverFavicons('https://example.com/feed.xml')

// Or provide existing feed content
const favicons = await discoverFavicons({
  url: 'https://example.com/feed.json',
  content: feedContent,
})
```

## Configuration

Customize discovery the same way as feeds:

```typescript
const favicons = await discoverFavicons(url, {
  methods: {
    html: true,
    guess: {
      uris: ['/favicon.ico', '/icon.svg'],
    },
  },
})
```

## Default Guess Paths

```typescript
import { defaultGuessPaths } from 'feedscout/favicons'

// [
//   '/favicon.ico',
//   '/apple-touch-icon.png',
//   '/apple-touch-icon-precomposed.png',
//   '/favicon.png',
//   '/favicon.svg',
// ]
```

## Default Link Selectors

Favicon discovery looks for these `rel` values in HTML `<link>` tags and HTTP `Link` headers:

```typescript
import { defaultIconRels, linkSelectors } from 'feedscout/favicons'

// ['icon', 'shortcut', 'alternate icon', 'apple-touch-icon', 'apple-touch-icon-precomposed']
```
