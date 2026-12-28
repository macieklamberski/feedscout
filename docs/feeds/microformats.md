---
title: "Discover Feeds: Microformats Method"
---

# Microformats Method

The Microformats method reads the page itself as a feed. Some sites publish no RSS or Atom and mark up the posts in their HTML with [h-feed](https://microformats.org/wiki/h-feed) and [h-entry](https://microformats.org/wiki/h-entry) instead.

It is off by default, because the result is an HTML page. Turn it on only when your code can read posts from microformats.

## Turning It On

Add `microformats` to the methods you use:

```typescript
const feeds = await discoverFeeds('https://example.com/blog', {
  methods: ['platform', 'html', 'headers', 'guess', 'microformats'],
})

// [{
//   url: 'https://example.com/blog',
//   isValid: true,
//   format: 'h-feed',
//   title: 'Example Blog',
//   siteUrl: 'https://example.com/blog',
//   method: 'microformats',
// }]
```

In the object syntax, set `microformats: true`. The method has no options.

## How It Works

The page counts as a feed in one of two cases:

- An `h-feed` holds at least one `h-entry`.
- Two or more `h-entry` stand on their own, not inside another `h-entry`.

A single `h-entry` outside an `h-feed` is the page of one post, so it is not returned.

The title is the `p-name` of the `h-feed`, or the `<title>` of the page when there is none.

The method reads the page already fetched and makes no request of its own, so the page does not count toward `maxUris`. It runs after the other methods. With `stopOnFirstMethod` or `stopOnFirstResult`, the page is returned only when they found no feed.

## Custom Extractors

With a custom [`extractFn`](/customization/data-extraction), the page is passed to your extractor with `method` set to `'microformats'`. Your extractor decides whether the page is a feed.
