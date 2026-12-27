import { lobsters } from 'urlatlas'
import { lobsters as lobstersIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

export const lobstersHandler: PlatformHandler = {
  match: (url) => {
    return lobsters.pages.readUrl(url)?.key === 'user'
  },

  // Only a user page carries the username the avatar row needs.
  resolve: (url) => {
    const values = lobsters.pages.readUrl(url)?.values
    const icon = lobstersIcons.buildUrl('user', values)

    if (!icon) {
      return []
    }

    return [{ uri: icon }]
  },
}
