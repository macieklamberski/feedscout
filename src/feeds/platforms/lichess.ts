import { lichess } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

export type LichessUrl =
  | { kind: 'blog'; username: string }
  | { kind: 'community'; language?: string }
  | { kind: 'officialBlog' }

const feeds = withHintLabels(lichess.feeds)

export const parseLichessUrl = (url: string): LichessUrl | undefined => {
  const page = lichess.pages.readUrl(url)

  // Every other page links only the site-wide updates feed, the platform's own news.
  if (!page || page.key === 'topic') {
    return
  }

  // User blog and its posts: /@/{user}/blog and /@/{user}/blog/{slug}/{id}.
  if (page.key === 'blog') {
    return { kind: 'blog', username: page.values.username }
  }

  if (page.key === 'community') {
    return { kind: 'community', language: page.values.language }
  }

  // Lichess redirects /blog and the old /blog/{id}/{slug} post URLs to the @/Lichess blog.
  return { kind: 'officialBlog' }
}

export const lichessHandler: PlatformHandler = {
  match: (url) => {
    return parseLichessUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseLichessUrl(url)

    if (!parsed) {
      return []
    }

    if (parsed.kind === 'blog') {
      const rawValues = lichess.pages.readUrl(url)?.rawValues

      return [feeds.getFeedEntry('blog', { values: { username: parsed.username }, rawValues })]
    }

    if (parsed.kind === 'community') {
      const rawValues = lichess.pages.readUrl(url)?.rawValues

      return [feeds.getFeedEntry('community', { values: { language: parsed.language }, rawValues })]
    }

    return [feeds.getFeedEntry('blog', { values: { username: 'Lichess' } })]
  },

  getFeedHint: feeds.getFeedHint,
}
