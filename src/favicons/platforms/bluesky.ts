import { bluesky } from 'urlatlas'
import { bluesky as blueskyIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getPointedUrl, parseResponseJson } from '../../common/utils/fetch.js'
import { getResponseReadLink } from '../../common/utils/links.js'
import type { FaviconEnricher } from '../types.js'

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

  const api = blueskyIcons.getIconEntry('profile', { handle: ref.id })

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
