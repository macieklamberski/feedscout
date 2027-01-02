import { dailymotion } from 'urlatlas'
import { dailymotion as dailymotionIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getPointedUrl, parseResponseJson } from '../../common/utils/fetch.js'
import { getResponseReadLink } from '../../common/utils/links.js'
import type { FaviconEnricher } from '../types.js'

const platform = 'dailymotion'

// The id is the API path, `user/{name}` or `playlist/{id}`.
const getApiPath = (url: string): string | undefined => {
  const page = dailymotion.pages.readUrl(url)

  if (page?.key === 'playlist') {
    return `playlist/${page.values.id}`
  }

  if (page?.key === 'user') {
    return `user/${page.values.username}`
  }
}

export const dailymotionHandler: PlatformHandler = {
  match: (url) => {
    return getApiPath(url) !== undefined
  },

  resolve: (url) => {
    const id = getApiPath(url)

    if (!id) {
      return []
    }

    return [{ platform, id, url }]
  },
}

export const dailymotionEnricher: FaviconEnricher = async (ref, context) => {
  if (ref.platform !== platform) {
    return
  }

  const page = dailymotion.pages.readUrl(ref.url)

  if (page?.key !== 'playlist' && page?.key !== 'user') {
    return []
  }

  const api =
    dailymotionIcons.getIconEntry('user', page.values) ??
    dailymotionIcons.getIconEntry('playlist', page.values)

  if (!api) {
    return []
  }

  const response = await context.fetchFn(api.uri)
  const value = getPointedUrl(parseResponseJson(response), api.pointers)
  const avatar = getResponseReadLink(response, context)(value)

  // An account without an avatar gets the generic silhouette.
  if (!avatar || dailymotionIcons.readUrl(avatar)?.row.isPlaceholder) {
    return []
  }

  return [avatar]
}
