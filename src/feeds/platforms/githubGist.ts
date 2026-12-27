import { githubGist } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: gists, starred.
// Handler needed for: discover, forks.

const feeds = withHintLabels(githubGist.feeds)

// A gist page, /{username}/{gist-id}, and the /public and /secret listings belong to the
// user's gists.
export const githubGistHandler: PlatformHandler = {
  match: (url) => {
    return githubGist.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = githubGist.pages.readUrl(url)

    if (!page) {
      return []
    }

    // The discover feed needs no value from the page, so every page builds it after its own feeds.
    if (page.key === 'discover') {
      return [feeds.getFeedEntry('discover')]
    }

    const values = { username: page.values.username }
    const { rawValues } = page

    if (page.key === 'starred') {
      return [feeds.getFeedEntry('starred', { values, rawValues }), feeds.getFeedEntry('discover')]
    }

    if (page.key === 'forks') {
      return [feeds.getFeedEntry('forks', { values, rawValues }), feeds.getFeedEntry('discover')]
    }

    return [feeds.getFeedEntry('gists', { values, rawValues }), feeds.getFeedEntry('discover')]
  },

  getFeedHint: feeds.getFeedHint,
}
