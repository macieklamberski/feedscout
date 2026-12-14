import { observable } from 'urlatlas'
import { observable as observableFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import type { FaviconEnricher } from '../types.js'
import { getPointedUrl, getResponseReadLink, parseResponseJson } from '../utils.js'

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

  const api = observableFavicons.getFaviconEntry('api', {
    values: { owner: ref.id },
    rawValues: observable.pages.readUrl(ref.url)?.rawValues,
  })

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
