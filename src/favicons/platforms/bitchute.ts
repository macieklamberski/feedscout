import { bitchute } from 'urlatlas'
import { bitchute as bitchuteIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getMetaLink, getReadLink } from '../../common/utils/links.js'

export const bitchuteHandler: PlatformHandler = {
  match: (url) => {
    return bitchute.pages.readUrl(url) !== undefined
  },

  resolve: (url, { content, ...context } = {}) => {
    const readLink = getReadLink(url, context)
    const image = content ? getMetaLink(content, 'og:image', readLink) : undefined

    // An unknown channel serves a generic sharing image.
    if (!image || bitchuteIcons.readUrl(image)?.row.isPlaceholder) {
      return []
    }

    return [{ uri: bitchuteIcons.getMainUrl(image) ?? image }]
  },
}
