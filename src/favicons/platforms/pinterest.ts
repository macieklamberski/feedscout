import { isLooseMatch, isNonEmptyString, parseJson } from 'trousse'
import { pinterest } from 'urlatlas'
import { pinterest as pinterestFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink, getScriptText, type ReadLinkFn } from '../../common/utils.js'
import { parsePinterestUrl } from '../../feeds/platforms/pinterest.js'
import type { FaviconEnricher } from '../types.js'
import { getResponseText } from '../utils.js'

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

    if (image && pinterestFavicons.readUrl(image)?.key !== 'placeholder') {
      return pinterestFavicons.getMainFaviconUrl(image) ?? image
    }
  }
}

export const pinterestHandler: PlatformHandler = {
  match: (url) => {
    return parsePinterestUrl(url) !== undefined
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
    const parsed = parsePinterestUrl(url)

    if (!parsed) {
      return []
    }

    // Only the profile page carries the user in its initial Redux state.
    if (parsed.kind !== 'user' || !content) {
      return [{ platform, id: parsed.username, url }]
    }

    const image = findProfileImage(content, parsed.username, createReadLink(url, resolveUrlFn))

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
  const image = findProfileImage(body, ref.id, createReadLink(profileUrl, context.resolveUrlFn))

  if (image) {
    return [image]
  }

  return []
}
