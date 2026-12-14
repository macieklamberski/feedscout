import { bitchute } from 'urlatlas'
import { bitchute as bitchuteFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getMetaLink, getReadLink } from '../../common/utils.js'

export const bitchuteHandler: PlatformHandler = {
  match: (url) => {
    return bitchute.pages.readUrl(url) !== undefined
  },

  resolve: (url, { content, ...context } = {}) => {
    const readLink = getReadLink(url, context)
    const image = content ? getMetaLink(content, 'og:image', readLink) : undefined

    // An unknown channel serves a generic sharing image.
    if (!image || bitchuteFavicons.readUrl(image)?.key === 'placeholder') {
      return []
    }

    return [{ uri: bitchuteFavicons.getMainFaviconUrl(image) ?? image }]
  },
}
