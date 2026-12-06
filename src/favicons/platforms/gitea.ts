import { decodeSegment, getPathSegments, parseUrl } from 'trousse'
import { gitea as giteaFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getGiteaPage, giteaHandler as giteaFeedHandler } from '../../feeds/platforms/gitea.js'

export const giteaHandler: PlatformHandler = {
  match: giteaFeedHandler.match,

  resolve: (url, content) => {
    const page = getGiteaPage(url, content)
    const root = parseUrl(page?.root)

    if (!page || !root) {
      return []
    }

    // The install root comes from the page, so the base path is passed as values: the table's
    // own site read cannot tell the base path from the owner.
    const base = getPathSegments(root)
    const values = {
      scheme: root.protocol.slice(0, -1),
      host: root.host,
      base: base.map((segment) => decodeSegment(segment) ?? segment),
      owner: page.owner,
    }
    const uri = giteaFavicons.getFaviconUrl('icon', { values, rawValues: { base } })

    if (!uri) {
      return []
    }

    return [{ uri }]
  },
}
