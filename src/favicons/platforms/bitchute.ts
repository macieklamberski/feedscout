import { bitchute } from 'urlatlas'
import { bitchute as bitchuteFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink, getMetaLink } from '../../common/utils.js'

export const bitchuteHandler: PlatformHandler = {
  match: (url) => {
    return bitchute.pages.readUrl(url) !== undefined
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
    const readLink = createReadLink(url, resolveUrlFn)
    const image = content ? getMetaLink(content, 'og:image', readLink) : undefined

    // An unknown channel serves a generic sharing image.
    if (!image || bitchuteFavicons.readUrl(image)?.key === 'placeholder') {
      return []
    }

    return [{ uri: bitchuteFavicons.getMainFaviconUrl(image) ?? image }]
  },
}
