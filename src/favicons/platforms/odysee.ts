import { isNonEmptyString } from 'trousse'
import { odysee } from 'urlatlas'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { parseResponseJson } from '../../common/utils/fetch.js'
import { getResponseReadLink } from '../../common/utils/links.js'
import type { FaviconEnricher } from '../types.js'

const platform = 'odysee'

const apiUrl = 'https://api.na-backend.odysee.com/api/v1/proxy?m=resolve'

const getChannel = (url: string): string | undefined => {
  const page = odysee.pages.readUrl(url)

  if (!page?.values.claimId) {
    return page?.values.name
  }

  return `${page.values.name}:${page.values.claimId}`
}

/** @deprecated Odysee's avatar lookup is a POST, which no urlatlas icons table describes. */
export const odyseeHandler: PlatformHandler = {
  match: (url) => {
    return getChannel(url) !== undefined
  },

  resolve: (url) => {
    const channel = getChannel(url)

    if (!channel) {
      return []
    }

    return [{ platform, id: channel, url }]
  },
}

/** @deprecated Odysee's avatar lookup is a POST, which no urlatlas icons table describes. */
export const odyseeEnricher: FaviconEnricher = async (ref, context) => {
  if (ref.platform !== platform) {
    return
  }

  const lbryUrl = `lbry://@${ref.id}`
  const body = JSON.stringify({ method: 'resolve', params: { urls: [lbryUrl] } })
  const response = await context.fetchFn(apiUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body,
  })
  const data = parseResponseJson(response)
  const value = data?.result?.[lbryUrl]?.value?.thumbnail?.url
  const thumbnail = isNonEmptyString(value)
    ? getResponseReadLink(response, context)(value)
    : undefined

  // The thumbnail is the channel's raw upload. The upload form crops it to square, but other
  // clients may not, so a few avatars are not square.
  if (thumbnail) {
    return [thumbnail]
  }

  return []
}
