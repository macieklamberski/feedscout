import { soundcloud as soundcloudFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink, getMetaLink } from '../../common/utils.js'
import { soundcloudHandler as soundcloudFeedHandler } from '../../feeds/platforms/soundcloud.js'

export const soundcloudHandler: PlatformHandler = {
  match: soundcloudFeedHandler.match,

  resolve: (url, { content, resolveUrlFn } = {}) => {
    const readLink = createReadLink(url, resolveUrlFn)
    const avatarUrl = getMetaLink(content ?? '', 'og:image', readLink)

    // A track or playlist with its own artwork carries an artwork image instead.
    if (!avatarUrl || soundcloudFavicons.readUrl(avatarUrl)?.key !== 'icon') {
      return []
    }

    return [{ uri: soundcloudFavicons.getMainFaviconUrl(avatarUrl) ?? avatarUrl }]
  },
}
