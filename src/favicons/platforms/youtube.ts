import { youtube as youtubeFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink, getMetaLink } from '../../common/utils.js'
import { parseYoutubeUrl } from '../../feeds/platforms/youtube.js'

const ownerThumbnailRegex = /"videoOwnerRenderer":\{"thumbnail":\{"thumbnails":\[\{"url":"([^"]+)"/

// A short or player page carries no video owner block, and a playlist page shows no single channel.
const iconKinds = ['channel', 'watch']

export const youtubeHandler: PlatformHandler = {
  match: (url) => {
    const kind = parseYoutubeUrl(url)?.kind

    return kind !== undefined && iconKinds.includes(kind)
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
    const kind = parseYoutubeUrl(url)?.kind

    if (!content) {
      return []
    }

    const readLink = createReadLink(url, resolveUrlFn)

    // A watch page's og:image is the video thumbnail, not the channel avatar.
    if (kind === 'watch') {
      const src = ownerThumbnailRegex.exec(content)?.[1]
      const thumbnail = readLink(src)

      if (!thumbnail) {
        return []
      }

      return [{ uri: youtubeFavicons.getMainFaviconUrl(thumbnail) ?? thumbnail }]
    }

    if (kind !== 'channel') {
      return []
    }

    const avatar = getMetaLink(content, 'og:image', readLink)

    if (!avatar) {
      return []
    }

    return [{ uri: youtubeFavicons.getMainFaviconUrl(avatar) ?? avatar }]
  },
}
