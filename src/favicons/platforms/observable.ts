import { observable } from 'urlatlas'
import { observable as observableIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getPointedUrl, parseResponseJson } from '../../common/utils/fetch.js'
import { getResponseReadLink } from '../../common/utils/links.js'
import type { FaviconEnricher } from '../types.js'

const platform = 'observable'

const getOwner = (url: string): string | undefined => {
  const page = observable.pages.readUrl(url)

  if (page?.key === 'user' || page?.key === 'collection') {
    return page.values.owner
  }
}

// Observable pages answer 429 from a bot checkpoint, so the owner comes from the URL.
export const observableHandler: PlatformHandler = {
  match: (url) => {
    return getOwner(url) !== undefined
  },

  resolve: (url) => {
    const owner = getOwner(url)

    if (!owner) {
      return []
    }

    return [{ platform, id: owner, url }]
  },
}

export const observableEnricher: FaviconEnricher = async (ref, context) => {
  if (ref.platform !== platform) {
    return
  }

  const api = observableIcons.getIconEntry(
    'user',
    { owner: ref.id },
    { rawValues: observable.pages.readUrl(ref.url)?.rawValues },
  )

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
