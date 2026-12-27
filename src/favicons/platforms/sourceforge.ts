import { sourceforge } from 'urlatlas'
import { sourceforge as sourceforgeIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

export const sourceforgeHandler: PlatformHandler = {
  match: (url) => {
    return sourceforge.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = sourceforge.pages.readUrl(url)
    const icon = sourceforgeIcons.buildUrl(
      'project',
      { project: page?.values.project },
      { rawValues: page?.rawValues },
    )

    if (!icon) {
      return []
    }

    return [{ uri: icon }]
  },
}
