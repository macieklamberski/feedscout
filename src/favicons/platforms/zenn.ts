import { isAnyOf } from 'trousse'
import { zenn } from 'urlatlas'
import { zenn as zennFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink, getMetaLink } from '../../common/utils.js'

// Article and book pages carry a wide generated card, so only the entity pages themselves match.
const handledKeys = ['user', 'topic', 'publication']

export const zennHandler: PlatformHandler = {
  match: (url) => {
    return isAnyOf(zenn.pages.readUrl(url)?.key, handledKeys)
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
    if (!content) {
      return []
    }

    const image = getMetaLink(content, 'og:image', createReadLink(url, resolveUrlFn))

    // Zenn serves its own logo for a missing profile or publication and a generic topic.png for a
    // topic without an image.
    if (!image || zennFavicons.readUrl(image)?.key === 'placeholder') {
      return []
    }

    return [{ uri: zennFavicons.getMainFaviconUrl(image) ?? image }]
  },
}
