import { bitchute } from 'urlatlas'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getMetaContent } from '../../common/utils.js'

export const bitchuteHandler: PlatformHandler = {
  match: (url) => {
    return bitchute.pages.readUrl(url) !== undefined
  },

  resolve: (_url, content) => {
    const image = content ? getMetaContent(content, 'og:image') : undefined

    // An unknown channel serves a generic sharing image.
    if (!image || bitchute.favicons.readUrl(image)?.key === 'placeholder') {
      return []
    }

    return [{ uri: bitchute.favicons.getMainFaviconUrl(image) ?? image }]
  },
}
