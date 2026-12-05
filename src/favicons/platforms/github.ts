import { github } from 'urlatlas'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

export const githubHandler: PlatformHandler = {
  match: (url) => {
    return github.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    // An organization discussions page names the organization, every other page its owner.
    const page = github.pages.readUrl(url)
    const uri = github.favicons.getFaviconUrl('icon', {
      values: page?.values,
      rawValues: page?.rawValues,
    })

    if (!uri) {
      return []
    }

    return [{ uri }]
  },
}
