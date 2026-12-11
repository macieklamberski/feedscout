import { isNonEmptyString } from 'trousse'
import { lemmy } from 'urlatlas'
import { lemmy as lemmyFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getMetaContent } from '../../common/utils.js'
import { lemmyHandler as lemmyFeedHandler } from '../../feeds/platforms/lemmy.js'
import type { FaviconEnricher } from '../types.js'
import { getPointedUrl, parseResponseJson } from '../utils.js'

const platform = 'lemmy'

const getProfileId = (url: string): string | undefined => {
  const page = lemmy.pages.readUrl(url, { isAnyHost: true })

  if (page?.key === 'community') {
    return `c/${page.values.community}`
  }

  if (page?.key === 'user') {
    return `u/${page.values.username}`
  }
}

export const lemmyHandler: PlatformHandler = {
  match: (url, { content, headers } = {}) => {
    return !!getProfileId(url) && lemmyFeedHandler.match(url, { content, headers })
  },

  resolve: (url, { content } = {}) => {
    const id = getProfileId(url)

    if (!id) {
      return []
    }

    // The page carries the community icon or user avatar as og:image, and none when it has none.
    const ogImage = content ? getMetaContent(content, 'og:image') : undefined

    if (isNonEmptyString(ogImage)) {
      return [{ uri: ogImage }]
    }

    return [{ platform, id, url }]
  },
}

export const lemmyEnricher: FaviconEnricher = async (ref, context) => {
  if (ref.platform !== platform) {
    return
  }

  // The ref URL names the community or user, and the API answers on the page's own host.
  const values = lemmy.pages.readUrl(ref.url, { isAnyHost: true })?.values
  const api = lemmyFavicons.getFaviconEntry('api', { values })

  if (!api) {
    return []
  }

  const response = await context.fetchFn(api.uri)
  const icon = getPointedUrl(parseResponseJson(response), api.pointers)

  if (!icon) {
    return []
  }

  return [icon]
}
