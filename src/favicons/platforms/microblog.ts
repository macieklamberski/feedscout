import { microblog } from 'urlatlas'
import { microblog as microblogFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

export const microblogHandler: PlatformHandler = {
  match: (url) => {
    return microblog.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const username = microblog.pages.readUrl(url)?.values.username
    const icon = microblogFavicons.getFaviconUrl('icon', { values: { username } })

    if (!icon) {
      return []
    }

    return [{ uri: icon }]
  },
}
