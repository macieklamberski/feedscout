import { bluesky } from 'urlatlas'
import { bluesky as blueskyFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import type { FaviconEnricher } from '../types.js'
import { getPointedUrl, getResponseReadLink, parseResponseJson } from '../utils.js'

const platform = 'bluesky'

export const blueskyHandler: PlatformHandler = {
  match: (url) => {
    return bluesky.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = bluesky.pages.readUrl(url)

    if (!page) {
      return []
    }

    return [{ platform, id: page.values.handle, url }]
  },
}

export const blueskyEnricher: FaviconEnricher = async (ref, context) => {
  if (ref.platform !== platform) {
    return
  }

  const api = blueskyFavicons.getFaviconEntry('api', { values: { handle: ref.id } })

  if (!api) {
    return []
  }

  const response = await context.fetchFn(api.uri)
  const value = getPointedUrl(parseResponseJson(response), api.pointers)
  const avatar = getResponseReadLink(response, context)(value)

  if (!avatar) {
    return []
  }

  return [avatar]
}
