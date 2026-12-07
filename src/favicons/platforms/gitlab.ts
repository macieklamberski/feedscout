import { parseUrl } from 'trousse'
import { gitlab as gitlabFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { gitlabHandler as gitlabFeedHandler, parseGitlabUrl } from '../../feeds/platforms/gitlab.js'
import type { FaviconEnricher } from '../types.js'
import { getPointedUrl, parseResponseJson } from '../utils.js'

const platform = 'gitlab'

export const gitlabHandler: PlatformHandler = {
  match: gitlabFeedHandler.match,

  resolve: (url) => {
    const namespace = parseGitlabUrl(url)?.namespace

    if (!namespace) {
      return []
    }

    return [{ platform, id: namespace, url }]
  },
}

export const gitlabEnricher: FaviconEnricher = async (ref, context) => {
  if (ref.platform !== platform) {
    return
  }

  const parsedUrl = parseUrl(ref.url)

  if (!parsedUrl) {
    return
  }

  const values = {
    scheme: parsedUrl.protocol.slice(0, -1),
    host: parsedUrl.host,
    namespace: ref.id,
  }
  const userApi = gitlabFavicons.getFaviconEntry('api', { values, variant: 'user' })
  const groupApi = gitlabFavicons.getFaviconEntry('api', { values, variant: 'group' })

  if (!userApi || !groupApi) {
    return []
  }

  const userResponse = await context.fetchFn(userApi.uri)
  const userAvatarUrl = getPointedUrl(parseResponseJson(userResponse), userApi.pointers)

  if (userAvatarUrl) {
    return [userAvatarUrl]
  }

  const groupResponse = await context.fetchFn(groupApi.uri)

  // The groups API answers 404 for a private group or a name that is no group, as the users API
  // answers an empty list for a name that is no user: nothing public to show.
  if (groupResponse.status === 404) {
    return []
  }

  const groupAvatarUrl = getPointedUrl(parseResponseJson(groupResponse), groupApi.pointers)

  if (groupAvatarUrl) {
    return [groupAvatarUrl]
  }

  return []
}
