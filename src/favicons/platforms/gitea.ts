import { gitea as giteaFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getGiteaPage, giteaHandler as giteaFeedHandler } from '../../feeds/platforms/gitea.js'

export const giteaHandler: PlatformHandler = {
  match: giteaFeedHandler.match,

  resolve: (url, { content } = {}) => {
    const page = getGiteaPage(url, content)
    const pageFavicons = giteaFavicons.forSite(url)

    if (!page || !pageFavicons) {
      return []
    }

    const uri = pageFavicons.getFaviconUrl('icon', {
      values: { base: page.base, owner: page.owner },
    })

    if (!uri) {
      return []
    }

    return [{ uri }]
  },
}
