import { sourceforge } from 'urlatlas'
import { sourceforge as sourceforgeIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

export const sourceforgeHandler: PlatformHandler = {
  match: (url) => {
    const page = sourceforge.pages.readUrl(url)

    // A user page, under /u/, belongs to no project.
    return page !== undefined && page.key !== 'user' && page.key !== 'user-tool'
  },

  resolve: (url) => {
    const page = sourceforge.pages.readUrl(url)

    if (!page || page.key === 'user' || page.key === 'user-tool') {
      return []
    }

    const icon = sourceforgeIcons.buildUrl(
      'project',
      { project: page.values.project },
      { rawValues: page.rawValues },
    )

    if (!icon) {
      return []
    }

    return [{ uri: icon }]
  },
}
