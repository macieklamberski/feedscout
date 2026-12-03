import { parseUrl } from 'trousse'
import { pika } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getTenantSubdomain } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: posts, tag.
// Handler adds formats for: posts (rss), tag (rss).

export type PikaUrl = { kind: 'tag'; tag: string } | { kind: 'blog' }

const domains = pika.hosts.tenant

const feeds = withHintLabels(pika.feeds)

export const parsePikaUrl = (url: string): PikaUrl | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl || !getTenantSubdomain(parsedUrl, domains)) {
    return
  }

  const page = pika.pages.readUrl(url)

  if (page?.key === 'tag') {
    return { kind: 'tag', tag: page.values.tag }
  }

  return { kind: 'blog' }
}

export const pikaHandler: PlatformHandler = {
  match: (url) => {
    return parsePikaUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parsePikaUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    if (parsed.kind === 'tag') {
      const values = { tag: parsed.tag }
      const rawValues = pika.pages.readUrl(url)?.rawValues

      return [
        page.getFeedEntry('tag', { values, rawValues, format: 'atom' }),
        page.getFeedEntry('tag', { values, rawValues, format: 'rss' }),
        page.getFeedEntry('posts', { format: 'atom' }),
        page.getFeedEntry('posts', { format: 'rss' }),
      ]
    }

    return [
      page.getFeedEntry('posts', { format: 'atom' }),
      page.getFeedEntry('posts', { format: 'rss' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
