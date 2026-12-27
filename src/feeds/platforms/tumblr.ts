import { tumblr } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: posts.
// Handler needed for: podcast, tag, theme-posts.

export type TumblrUrl = { kind: 'blog'; blog: string } | { kind: 'tag'; blog: string; tag: string }

const feeds = withHintLabels(tumblr.feeds)

// www.tumblr.com/{blog} and the legacy www.tumblr.com/blog/view/{blog} show a blog, and
// www.tumblr.com/{blog}/tagged/{tag} its tagged posts.
export const parseTumblrUrl = (url: string): TumblrUrl | undefined => {
  const page = tumblr.pages.readUrl(url)

  if (page?.key === 'tag') {
    return { kind: 'tag', blog: page.values.blog, tag: page.values.tag }
  }

  if (page?.key === 'blog') {
    return { kind: 'blog', blog: page.values.blog }
  }
}

export const tumblrHandler: PlatformHandler = {
  match: (url) => {
    return parseTumblrUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseTumblrUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    const { blog } = parsed

    // The blog's posts and podcast need no value from the page but its blog, so every page builds
    // them after its own feeds.
    if (parsed.kind === 'tag') {
      return [
        page.getFeedEntry('tag', {
          values: { blog, tag: parsed.tag },
          rawValues: tumblr.pages.readUrl(url)?.rawValues,
        }),
        page.getFeedEntry('posts', { values: { blog } }),
        page.getFeedEntry('theme-posts', { values: { blog } }),
        page.getFeedEntry('podcast', { values: { blog } }),
      ]
    }

    return [
      page.getFeedEntry('posts', { values: { blog } }),
      page.getFeedEntry('theme-posts', { values: { blog } }),
      page.getFeedEntry('podcast', { values: { blog } }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
