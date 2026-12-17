import { isAnyOf } from 'trousse'
import { githubGist } from 'urlatlas'
import { githubGist as githubGistIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Pages with an owner: the discover page has none.
const ownerKeys = ['user', 'starred', 'forks']

export const githubGistHandler: PlatformHandler = {
  match: (url) => {
    return isAnyOf(githubGist.pages.readUrl(url)?.key, ownerKeys)
  },

  resolve: (url) => {
    const page = githubGist.pages.readUrl(url)
    const uri = githubGistIcons.buildUrl('user', page?.values, { rawValues: page?.rawValues })

    if (!uri) {
      return []
    }

    return [{ uri }]
  },
}
