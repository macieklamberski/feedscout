---
title: "Discover Feeds: JSON-LD Method"
---

# JSON-LD Method

The JSON-LD method reads the page itself as a feed. Some sites list their posts in a `<script type="application/ld+json">` block, as a [Blog](https://schema.org/Blog).

It is off by default, because the result is an HTML page. Turn it on only when your code can read posts from JSON-LD.

## Turning It On

Add `jsonLd` to the methods you use:

```typescript
const feeds = await discoverFeeds('https://example.com/blog', {
  methods: ['platform', 'html', 'headers', 'guess', 'jsonLd'],
})

// [{
//   url: 'https://example.com/blog',
//   isValid: true,
//   format: 'json-ld',
//   title: 'Example Blog',
//   description: 'A blog about examples',
//   siteUrl: 'https://example.com/blog',
//   method: 'jsonLd',
// }]
```

In the object syntax, set `jsonLd: true`. The method has no options.

## How It Works

The page counts as a feed when its JSON-LD has a `Blog` with at least one post in `blogPost` or `blogPosts`. A post is an object, so a list of plain texts does not count.

The `Blog` has to be at the top level of a block or in an `@graph`. One nested in another object, such as the `isPartOf` of a post, does not count.

The title and the description are the `name` and the `description` of the `Blog`.

The method reads the page already fetched and makes no second request, so the page does not count toward `maxUris`. It runs after the other methods. With `stopOnFirstMethod` or `stopOnFirstResult`, the page is returned only when they found no feed.

## Custom Extractors

With a custom [`extractFn`](/customization/data-extraction), the page is passed to your extractor with `method` set to `'jsonLd'`. Your extractor decides whether the page is a feed.
