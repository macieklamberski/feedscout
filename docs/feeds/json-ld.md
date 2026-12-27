---
title: "Discover Feeds: JSON-LD Method"
---

# JSON-LD Method

The JSON-LD method reads the page itself as a feed. Some sites list their posts in a `<script type="application/ld+json">` block, as a [DataFeed](https://schema.org/DataFeed) or a [Blog](https://schema.org/Blog).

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

The page counts as a feed when its JSON-LD has one of these with at least one entry:

- A `DataFeed` with entries in `dataFeedElement`.
- A `Blog` with entries in `blogPost` or `blogPosts`.

An entry is an object, so a list of plain texts does not count.

The object has to be at the top level of a block or in an `@graph`. A `Blog` nested in another object, such as the `isPartOf` of a post, does not count.

The title and the description are the `name` and the `description` of that object.

The method reads the page already fetched and makes no second request for it, so the page does not count toward `maxUris`. It runs after the other methods. With `stopOnFirstMethod` or `stopOnFirstResult`, the page is returned only when they found no feed.

## Feeds a DataFeed Names

A `DataFeed` can also name a feed at another address in `url`, `mainEntityOfPage` or `sameAs`. The method tests these URLs like the ones from the other methods, and returns them as `rss`, `atom`, `rdf` or `json` when they serve a feed. They come before the page.

## Custom Extractors

With a custom [`extractFn`](/customization/data-extraction), the page is passed to your extractor with `method` set to `'jsonLd'`. Your extractor decides whether the page is a feed.
