import { parseUrl } from 'trousse'
import { ghost } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getTenantSubdomain } from '../../common/utils.js'

// Discoverability: Discoverable without handler.

export type GhostUrl =
  | { kind: 'tag'; tag: string }
  | { kind: 'author'; author: string }
  | { kind: 'blog' }

const domains = ghost.hosts.tenant

const feeds = withHintLabels(ghost.feeds)

export const parseGhostUrl = (url: string): GhostUrl | undefined => {
  const parsedUrl = parseUrl(url)

  if (!parsedUrl) {
    return
  }

  if (!getTenantSubdomain(parsedUrl, domains)) {
    return
  }

  const page = ghost.pages.readUrl(url, { isAnyHost: true })

  if (page?.key === 'tag') {
    return { kind: 'tag', tag: page.values.tag }
  }

  if (page?.key === 'author') {
    return { kind: 'author', author: page.values.author }
  }

  return { kind: 'blog' }
}

export const ghostHandler: PlatformHandler = {
  match: (url) => {
    return parseGhostUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseGhostUrl(url)
    const page = feeds.forSite(url)

    if (!parsed || !page) {
      return []
    }

    const rawValues = ghost.pages.readUrl(url, { isAnyHost: true })?.rawValues

    if (parsed.kind === 'tag') {
      return [
        page.getFeedEntry('tag', { values: { tag: parsed.tag }, rawValues }),
        page.getFeedEntry('blog'),
      ]
    }

    if (parsed.kind === 'author') {
      return [
        page.getFeedEntry('author', { values: { author: parsed.author }, rawValues }),
        page.getFeedEntry('blog'),
      ]
    }

    return [page.getFeedEntry('blog')]
  },

  getFeedHint: feeds.getFeedHint,
}
