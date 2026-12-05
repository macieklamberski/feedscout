import { sourceforge } from 'urlatlas'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

export const sourceforgeHandler: PlatformHandler = {
  match: (url) => {
    return sourceforge.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = sourceforge.pages.readUrl(url)
    const icon = sourceforge.favicons.getFaviconUrl('icon', {
      values: { project: page?.values.project },
      rawValues: page?.rawValues,
    })

    if (!icon) {
      return []
    }

    return [{ uri: icon }]
  },
}
