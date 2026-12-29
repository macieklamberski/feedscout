import { medium } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: posts, publication.
// Handler needed for: tag.

export type MediumUrl =
  | { kind: 'user'; username: string }
  | { kind: 'tag'; tag: string }
  | { kind: 'publication'; publication: string; tag?: string }
  | { kind: 'subdomain'; subdomain: string; tag?: string }

const feeds = withHintLabels(medium.feeds)

export const parseMediumUrl = (url: string): MediumUrl | undefined => {
  const page = medium.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'user') {
    return { kind: 'user', username: page.values.username }
  }

  if (page.key === 'tag') {
    return { kind: 'tag', tag: page.values.tag }
  }

  if (page.key === 'publication') {
    return { kind: 'publication', publication: page.values.publication, tag: page.values.tag }
  }

  if (page.key === 'subdomain') {
    return { kind: 'subdomain', subdomain: page.values.subdomain, tag: page.values.tag }
  }
}

export const mediumHandler: PlatformHandler = {
  match: (url) => {
    return parseMediumUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseMediumUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = medium.pages.readUrl(url)?.rawValues

    if (parsed.kind === 'user') {
      return [feeds.getFeedEntry('posts', { values: { username: parsed.username }, rawValues })]
    }

    if (parsed.kind === 'tag') {
      return [feeds.getFeedEntry('tag', { values: { tag: parsed.tag }, rawValues })]
    }

    if (parsed.kind === 'publication' && parsed.tag) {
      const params = { publication: parsed.publication, tag: parsed.tag }

      return [feeds.getFeedEntry('tagged', { values: params, rawValues })]
    }

    if (parsed.kind === 'publication') {
      return [
        feeds.getFeedEntry('publication', {
          values: { publication: parsed.publication },
          rawValues,
        }),
      ]
    }

    const page = feeds.forSite(url)

    if (!page) {
      return []
    }

    if (parsed.tag) {
      return [page.getFeedEntry('tagged', { values: { tag: parsed.tag }, rawValues })]
    }

    return [page.getFeedEntry('publication')]
  },

  getFeedHint: feeds.getFeedHint,
}
