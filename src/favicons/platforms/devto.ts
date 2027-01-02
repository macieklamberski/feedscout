import { devto } from 'urlatlas'
import { devto as devtoIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getPointedUrl, parseResponseJson } from '../../common/utils/fetch.js'
import { getResponseReadLink } from '../../common/utils/links.js'
import type { FaviconEnricher } from '../types.js'

const platform = 'devto'

export const devtoHandler: PlatformHandler = {
  match: (url) => {
    return devto.pages.readUrl(url)?.key === 'profile'
  },

  resolve: (url) => {
    const page = devto.pages.readUrl(url)

    if (page?.key !== 'profile') {
      return []
    }

    return [{ platform, id: page.values.owner, url }]
  },
}

export const devtoEnricher: FaviconEnricher = async (ref, context) => {
  if (ref.platform !== platform) {
    return
  }

  const values = { owner: ref.id }
  const userApi = devtoIcons.getIconEntry('profile', values, {
    select: (row) => row.variant === 'user',
  })
  const organizationApi = devtoIcons.getIconEntry('profile', values, {
    select: (row) => row.variant === 'organization',
  })

  if (!userApi || !organizationApi) {
    return []
  }

  let api = userApi
  let response = await context.fetchFn(api.uri)

  // An organization's name answers 404 from the users API, and the organizations API has it.
  if (response.status === 404) {
    api = organizationApi
    response = await context.fetchFn(api.uri)
  }

  const value = getPointedUrl(parseResponseJson(response), api.pointers)
  const profileImage = getResponseReadLink(response, context)(value)

  if (!profileImage) {
    return []
  }

  return [profileImage]
}
