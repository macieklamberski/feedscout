import { gitea as giteaIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getGiteaPage, giteaHandler as giteaFeedHandler } from '../../feeds/platforms/gitea.js'

export const giteaHandler: PlatformHandler = {
  match: giteaFeedHandler.match,

  resolve: (url, { content } = {}) => {
    const page = getGiteaPage(url, content)
    const pageIcons = giteaIcons.forSite(url)

    if (!page || !pageIcons) {
      return []
    }

    const uri = pageIcons.buildUrl('user', { base: page.base, owner: page.owner })

    if (!uri) {
      return []
    }

    return [{ uri }]
  },
}
