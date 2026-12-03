import { getPathSegments, isAnyOf, isHostOf } from 'trousse'
import { aladin } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { digitsRegex } from '../../common/utils.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: posts.
// Handler needed for: category.

export type AladinUrl =
  | { kind: 'blog'; username: string }
  | { kind: 'category'; username: string; categoryId: string }

const hosts = aladin.hosts.exact

const feeds = withHintLabels(aladin.feeds)

export const parseAladinUrl = (url: string): AladinUrl | undefined => {
  if (!isHostOf(url, hosts)) {
    return
  }

  const [username, section, value] = getPathSegments(url)

  // A dotted segment such as ScriptResource.axd is a file of the site.
  if (!username || username.includes('.')) {
    return
  }

  if (isAnyOf(section, 'category') && value && digitsRegex.test(value)) {
    return { kind: 'category', username, categoryId: value }
  }

  return { kind: 'blog', username }
}

export const aladinHandler: PlatformHandler = {
  match: (url) => {
    return parseAladinUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = parseAladinUrl(url)

    if (!page) {
      return []
    }

    const rawValues = aladin.pages.readUrl(url)?.rawValues

    if (page.kind === 'category') {
      // Only the blog's subscribe page links a category feed, as an http url that redirects here.
      return [
        feeds.getFeedEntry('category', {
          values: {
            username: page.username,
            categoryId: page.categoryId,
          },
          rawValues,
        }),
        feeds.getFeedEntry('posts', { values: { username: page.username }, rawValues }),
      ]
    }

    return [feeds.getFeedEntry('posts', { values: { username: page.username }, rawValues })]
  },

  getFeedHint: feeds.getFeedHint,
}
