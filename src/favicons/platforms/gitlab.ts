import { parseUrl } from 'trousse'
import { gitlab as gitlabIcons, gravatar as gravatarIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { gitlabHandler as gitlabFeedHandler, parseGitlabUrl } from '../../feeds/platforms/gitlab.js'
import type { FaviconEnricher } from '../types.js'
import { getPointedUrl, getResponseReadLink, parseResponseJson } from '../utils.js'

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

  // biome-ignore lint/plugin/noUrlHookBypass: The ref url is the page url the handler matched after matchUrlFn.
  const parsedUrl = parseUrl(ref.url)

  if (!parsedUrl) {
    return
  }

  const values = {
    scheme: parsedUrl.protocol.slice(0, -1),
    host: parsedUrl.host,
    namespace: ref.id,
  }
  const userApi = gitlabIcons.getIconEntry('namespace', values, {
    select: (row) => row.variant === 'user',
  })
  const groupApi = gitlabIcons.getIconEntry('namespace', values, {
    select: (row) => row.variant === 'group',
  })

  if (!userApi || !groupApi) {
    return []
  }

  const userResponse = await context.fetchFn(userApi.uri)
  const userValue = getPointedUrl(parseResponseJson(userResponse), userApi.pointers)
  const userAvatarUrl = getResponseReadLink(userResponse, context)(userValue)

  // gitlab.com points a user with no upload at a Gravatar identicon, and the gravatar table's main
  // URL answers 404 where the address has no Gravatar.
  if (userAvatarUrl) {
    return [gravatarIcons.getMainUrl(userAvatarUrl) ?? userAvatarUrl]
  }

  const groupResponse = await context.fetchFn(groupApi.uri)

  // The groups API answers 404 for a private group or a name that is no group, as the users API
  // answers an empty list for a name that is no user: nothing public to show.
  if (groupResponse.status === 404) {
    return []
  }

  const groupValue = getPointedUrl(parseResponseJson(groupResponse), groupApi.pointers)
  const groupAvatarUrl = getResponseReadLink(groupResponse, context)(groupValue)

  if (groupAvatarUrl) {
    return [groupAvatarUrl]
  }

  return []
}
