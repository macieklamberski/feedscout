import { isNonEmptyString, isPlainObject } from 'trousse'
import { behance } from 'urlatlas'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getReadLink } from '../../common/utils/links.js'
import { getJsonLd } from '../../common/utils/pages.js'

// Profile pages carry a JSON-LD Person whose `image` lists the same square avatar
// in several sizes, not sorted, topping out at 138 or 276 pixels depending on the account.
const getPersonImage = (content: string): string | undefined => {
  for (const data of getJsonLd(content)) {
    if (!isPlainObject(data) || data['@type'] !== 'Person' || !Array.isArray(data.image)) {
      continue
    }

    let largestUrl: string | undefined
    let largestWidth = 0

    for (const image of data.image) {
      const width = Number.parseInt(image?.width, 10)

      if (!isNonEmptyString(image?.url) || !(width > largestWidth)) {
        continue
      }

      largestUrl = image.url
      largestWidth = width
    }

    return largestUrl
  }
}

export const behanceHandler: PlatformHandler = {
  match: (url) => {
    return behance.pages.readUrl(url)?.key === 'profile'
  },

  resolve: (url, { content, ...context } = {}) => {
    if (!content) {
      return []
    }

    const image = getReadLink(url, context)(getPersonImage(content))

    if (!image) {
      return []
    }

    return [{ uri: image }]
  },
}
