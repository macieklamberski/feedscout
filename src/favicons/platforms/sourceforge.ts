import { sourceforge } from 'urlatlas'
import { sourceforge as sourceforgeFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

export const sourceforgeHandler: PlatformHandler = {
  match: (url) => {
    return sourceforge.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = sourceforge.pages.readUrl(url)
    const icon = sourceforgeFavicons.getFaviconUrl('icon', {
      values: { project: page?.values.project },
      rawValues: page?.rawValues,
    })

    if (!icon) {
      return []
    }

    return [{ uri: icon }]
  },
}
