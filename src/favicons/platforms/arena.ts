import { isAnyOf } from 'trousse'
import { arena } from 'urlatlas'
import { arena as arenaFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink, getMetaLink, type ReadLinkFn } from '../../common/utils.js'
import type { FaviconEnricher } from '../types.js'
import { getPointedUrl, parseResponseJson } from '../utils.js'

const platform = 'arena'

// The editorial pages have no owner.
const ownerKeys = ['profile', 'channel']

// Accounts without an avatar get the site-wide og-image.png on the profile page.
const getAvatarUrls = (value: string, readLink: ReadLinkFn): Array<string> => {
  const image = readLink(value)

  if (!image || arenaFavicons.readUrl(image)?.key === 'placeholder') {
    return []
  }

  return [arenaFavicons.getMainFaviconUrl(image) ?? image]
}

export const arenaHandler: PlatformHandler = {
  match: (url) => {
    return isAnyOf(arena.pages.readUrl(url)?.key, ownerKeys)
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
    const page = arena.pages.readUrl(url)

    // The og:image of a channel page is one of its blocks, not the owner's avatar.
    if (page?.key === 'channel') {
      return [{ platform, id: `${page.values.username}/${page.values.channel}`, url }]
    }

    if (page?.key !== 'profile') {
      return []
    }

    const readLink = createReadLink(url, resolveUrlFn)
    const image = content ? getMetaLink(content, 'og:image', readLink) : undefined

    if (!image) {
      return []
    }

    return getAvatarUrls(image, readLink).map((uri) => ({ uri }))
  },
}

export const arenaEnricher: FaviconEnricher = async (ref, context) => {
  if (ref.platform !== platform) {
    return
  }

  const page = arena.pages.readUrl(ref.url)

  if (page?.key !== 'channel') {
    return []
  }

  const { username, channel } = page.values
  const api = arenaFavicons.getFaviconEntry('api', { values: { channel } })

  if (!api) {
    return []
  }

  const response = await context.fetchFn(api.uri)
  const data = parseResponseJson(response)
  const display = getPointedUrl(data, api.pointers)

  // The API also looks channels up by numeric id, so /block/{id} and profile
  // subpages would otherwise resolve to another user's channel.
  if (data?.user?.slug !== username || !display) {
    return []
  }

  return getAvatarUrls(display, createReadLink(response.url, context.resolveUrlFn))
}
