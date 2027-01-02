import { youtube as youtubeIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getMetaLink, getReadLink } from '../../common/utils/links.js'
import { parseYoutubeUrl } from '../../feeds/platforms/youtube.js'

const ownerThumbnailRegex = /"videoOwnerRenderer":\{"thumbnail":\{"thumbnails":\[\{"url":"([^"]+)"/

// A short or player page carries no video owner block, and a playlist page shows no single channel.
const iconKinds = ['channel', 'watch']

export const youtubeHandler: PlatformHandler = {
  match: (url) => {
    const kind = parseYoutubeUrl(url)?.kind

    return kind !== undefined && iconKinds.includes(kind)
  },

  resolve: (url, { content, ...context } = {}) => {
    const kind = parseYoutubeUrl(url)?.kind

    if (!content) {
      return []
    }

    const readLink = getReadLink(url, context)

    // A watch page's og:image is the video thumbnail, not the channel avatar.
    if (kind === 'watch') {
      const src = ownerThumbnailRegex.exec(content)?.[1]
      const thumbnail = readLink(src)

      if (!thumbnail) {
        return []
      }

      return [{ uri: youtubeIcons.getMainUrl(thumbnail) ?? thumbnail }]
    }

    if (kind !== 'channel') {
      return []
    }

    const avatar = getMetaLink(content, 'og:image', readLink)

    if (!avatar) {
      return []
    }

    return [{ uri: youtubeIcons.getMainUrl(avatar) ?? avatar }]
  },
}
