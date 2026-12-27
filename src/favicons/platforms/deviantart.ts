import { isAnyOf } from 'trousse'
import { deviantart } from 'urlatlas'
import { deviantart as deviantartIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// The tag and daily deviation pages have no owner.
const ownerKeys = ['favourites', 'folder', 'journal', 'profile']

export const deviantartHandler: PlatformHandler = {
  match: (url) => {
    return isAnyOf(deviantart.pages.readUrl(url)?.key, ownerKeys)
  },

  resolve: (url) => {
    const page = deviantart.pages.readUrl(url)

    if (!page || !('username' in page.values)) {
      return []
    }

    const values = { username: page.values.username }
    return deviantartIcons.buildUrls('profile', values).map((uri) => ({ uri }))
  },
}
