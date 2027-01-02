import { isLooseMatch, isNonEmptyString, parseJson } from 'trousse'
import { pinterest } from 'urlatlas'
import { pinterest as pinterestIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getResponseText } from '../../common/utils/fetch.js'
import { getReadLink, getResponseReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { getScriptText } from '../../common/utils/pages.js'
import { parsePinterestUrl } from '../../feeds/platforms/pinterest.js'
import type { FaviconEnricher } from '../types.js'

const platform = 'pinterest'

type PinterestProps = {
  initialReduxState?: { users?: Record<string, { username?: string; image_xlarge_url?: string }> }
}

const findProfileImage = (
  content: string,
  username: string,
  readLink: ReadLinkFn,
): string | undefined => {
  const json = getScriptText(content, '__PWS_INITIAL_PROPS__')

  if (!json) {
    return
  }

  const users = parseJson<PinterestProps>(json)?.initialReduxState?.users ?? {}

  for (const user of Object.values(users)) {
    if (!isLooseMatch(user?.username, username)) {
      continue
    }

    const value = user.image_xlarge_url
    const image = isNonEmptyString(value) ? readLink(value) : undefined

    if (image && !pinterestIcons.readUrl(image)?.row.isPlaceholder) {
      return pinterestIcons.getMainUrl(image) ?? image
    }
  }
}

export const pinterestHandler: PlatformHandler = {
  match: (url) => {
    return parsePinterestUrl(url) !== undefined
  },

  resolve: (url, { content, ...context } = {}) => {
    const parsed = parsePinterestUrl(url)

    if (!parsed) {
      return []
    }

    // Only the profile page carries the user in its initial Redux state.
    if (parsed.kind !== 'user' || !content) {
      return [{ platform, id: parsed.username, url }]
    }

    const image = findProfileImage(content, parsed.username, getReadLink(url, context))

    if (!image) {
      return []
    }

    return [{ uri: image }]
  },
}

export const pinterestEnricher: FaviconEnricher = async (ref, context) => {
  if (ref.platform !== platform) {
    return
  }

  const rawValues = pinterest.pages.readUrl(ref.url)?.rawValues
  const profileUrl = pinterest.pages
    .forSite(ref.url)
    ?.buildUrl('user', { username: ref.id }, { rawValues })

  if (!profileUrl) {
    return []
  }

  const response = await context.fetchFn(profileUrl)
  const body = getResponseText(response)
  const image = findProfileImage(body, ref.id, getResponseReadLink(response, context))

  if (image) {
    return [image]
  }

  return []
}
