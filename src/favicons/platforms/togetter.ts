import { isNonEmptyString, isPlainObject } from 'trousse'
import { togetter } from 'urlatlas'
import { x as xFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getJsonLd } from '../../common/utils.js'

// The ProfilePage avatar is the user's X avatar at 48 by 48 pixels.
const getProfileImage = (content: string): string | undefined => {
  for (const item of getJsonLd(content).flat()) {
    if (!isPlainObject(item) || item['@type'] !== 'ProfilePage') {
      continue
    }

    const entity = item.mainEntity

    if (isPlainObject(entity) && isNonEmptyString(entity.image)) {
      return xFavicons.getMainFaviconUrl(entity.image) ?? entity.image
    }
  }
}

export const togetterHandler: PlatformHandler = {
  match: (url) => {
    return togetter.pages.readUrl(url)?.key === 'user'
  },

  resolve: (_url, { content } = {}) => {
    if (!content) {
      return []
    }

    const image = getProfileImage(content)

    if (!image) {
      return []
    }

    return [{ uri: image }]
  },
}
