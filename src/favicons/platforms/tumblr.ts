import { tumblr as tumblrFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { parseTumblrUrl, tumblrHandler as tumblrFeedHandler } from '../../feeds/platforms/tumblr.js'

export const tumblrHandler: PlatformHandler = {
  match: tumblrFeedHandler.match,

  resolve: (url) => {
    const blog = parseTumblrUrl(url)?.blog
    const icon = tumblrFavicons.getFaviconUrl('icon', { values: { blog } })

    if (!icon) {
      return []
    }

    return [{ uri: icon }]
  },
}
