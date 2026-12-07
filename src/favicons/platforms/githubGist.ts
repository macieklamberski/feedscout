import { isAnyOf } from 'trousse'
import { githubGist } from 'urlatlas'
import { githubGist as githubGistFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Pages with an owner: the discover page has none.
const ownerKeys = ['user', 'starred', 'forks']

export const githubGistHandler: PlatformHandler = {
  match: (url) => {
    return isAnyOf(githubGist.pages.readUrl(url)?.key, ownerKeys)
  },

  resolve: (url) => {
    const page = githubGist.pages.readUrl(url)
    const uri = githubGistFavicons.getFaviconUrl('icon', {
      values: page?.values,
      rawValues: page?.rawValues,
    })

    if (!uri) {
      return []
    }

    return [{ uri }]
  },
}
