import { isAnyOf } from 'trousse'
import { zenn } from 'urlatlas'
import { zenn as zennIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getMetaLink, getReadLink } from '../../common/utils/links.js'

// Article and book pages carry a wide generated card, so only the entity pages themselves match.
const handledKeys = ['user', 'topic', 'publication']

export const zennHandler: PlatformHandler = {
  match: (url) => {
    return isAnyOf(zenn.pages.readUrl(url)?.key, handledKeys)
  },

  resolve: (url, { content, ...context } = {}) => {
    if (!content) {
      return []
    }

    const image = getMetaLink(content, 'og:image', getReadLink(url, context))

    // Zenn serves its own logo for a missing profile or publication and a generic topic.png for a
    // topic without an image.
    if (!image || zennIcons.readUrl(image)?.row.isPlaceholder) {
      return []
    }

    return [{ uri: zennIcons.getMainUrl(image) ?? image }]
  },
}
