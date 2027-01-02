import { soundcloud as soundcloudIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getMetaLink, getReadLink } from '../../common/utils/links.js'
import { soundcloudHandler as soundcloudFeedHandler } from '../../feeds/platforms/soundcloud.js'

export const soundcloudHandler: PlatformHandler = {
  match: soundcloudFeedHandler.match,

  resolve: (url, { content, ...context } = {}) => {
    const readLink = getReadLink(url, context)
    const avatarUrl = getMetaLink(content ?? '', 'og:image', readLink)

    // A track or playlist with its own artwork carries an artwork image instead.
    if (!avatarUrl) {
      return []
    }

    const match = soundcloudIcons.readUrl(avatarUrl)

    if (match?.key !== 'user' || 'isPlaceholder' in match.row) {
      return []
    }

    return [{ uri: soundcloudIcons.getMainUrl(avatarUrl) ?? avatarUrl }]
  },
}
