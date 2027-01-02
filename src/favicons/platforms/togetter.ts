import { isNonEmptyString, isPlainObject } from 'trousse'
import { togetter } from 'urlatlas'
import { x as xIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { getJsonLd } from '../../common/utils/pages.js'

// The ProfilePage avatar is the user's X avatar at 48 by 48 pixels.
const getProfileImage = (content: string, readLink: ReadLinkFn): string | undefined => {
  for (const item of getJsonLd(content).flat()) {
    if (!isPlainObject(item) || item['@type'] !== 'ProfilePage') {
      continue
    }

    const entity = item.mainEntity

    if (!isPlainObject(entity) || !isNonEmptyString(entity.image)) {
      continue
    }

    const image = readLink(entity.image)

    if (image) {
      return xIcons.getMainUrl(image) ?? image
    }
  }
}

export const togetterHandler: PlatformHandler = {
  match: (url) => {
    return togetter.pages.readUrl(url)?.key === 'user'
  },

  resolve: (url, { content, ...context } = {}) => {
    if (!content) {
      return []
    }

    const image = getProfileImage(content, getReadLink(url, context))

    if (!image) {
      return []
    }

    return [{ uri: image }]
  },
}
