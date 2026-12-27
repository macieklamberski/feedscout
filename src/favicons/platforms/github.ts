import { github } from 'urlatlas'
import { github as githubIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

export const githubHandler: PlatformHandler = {
  match: (url) => {
    return github.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    // An organization discussions page names the organization, every other page its owner.
    const page = github.pages.readUrl(url)
    const options = { rawValues: page?.rawValues }
    const uri =
      githubIcons.buildUrl('user', page?.values, options) ??
      githubIcons.buildUrl('discussions', page?.values, options)

    if (!uri) {
      return []
    }

    return [{ uri }]
  },
}
