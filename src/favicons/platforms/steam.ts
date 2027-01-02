import { isAnyOf } from 'trousse'
import { steam } from 'urlatlas'
import { steam as steamIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getPointedUrl, parseResponseJson } from '../../common/utils/fetch.js'
import { getMetaLink, getReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { findElement, hasClass, readLinkAttribute } from '../../common/utils/pages.js'
import type { FaviconEnricher } from '../types.js'

const platform = 'steam'

const findAppIcon = (content: string | undefined, readLink: ReadLinkFn): string | undefined => {
  const image = findElement(content, (element) => {
    return (
      element.name === 'img' &&
      hasClass(element.parent, 'apphub_AppIcon') &&
      readLinkAttribute(element, 'src', readLink) !== undefined
    )
  })

  return readLinkAttribute(image, 'src', readLink)
}

const getIconUrl = (image: string): string => {
  return steamIcons.getMainUrl(image) ?? image
}

export const steamHandler: PlatformHandler = {
  match: (url) => {
    // Only an app or a group has an icon to show.
    return isAnyOf(steam.pages.readUrl(url)?.key, ['storeApp', 'app', 'group'])
  },

  // Age-gated store pages and store app news pages carry no app icon in their markup.
  resolve: (url, { content, ...context } = {}) => {
    const readLink = getReadLink(url, context)
    const appIcon = findAppIcon(content, readLink)

    if (appIcon) {
      return [{ uri: getIconUrl(appIcon) }]
    }

    const page = steam.pages.readUrl(url)

    // A group page carries the group avatar in its preview image.
    if (page?.key === 'group') {
      const avatar = getMetaLink(content ?? '', 'og:image', readLink)

      if (!avatar) {
        return []
      }

      return [{ uri: getIconUrl(avatar) }]
    }

    if (page?.key !== 'storeApp' && page?.key !== 'app') {
      return []
    }

    return [{ platform, id: page.values.appId, url }]
  },
}

export const steamEnricher: FaviconEnricher = async (ref, context) => {
  if (ref.platform !== platform) {
    return
  }

  const api = steamIcons.getIconEntry('app', { appId: ref.id })

  if (!api) {
    return []
  }

  const response = await context.fetchFn(api.uri)
  const icon = getPointedUrl(parseResponseJson(response), api.pointers)
  const iconUrl = steamIcons.buildUrl(
    'app',
    { appId: ref.id, icon },
    { select: (row) => !row.isBuildOnly },
  )

  if (!iconUrl) {
    return []
  }

  return [iconUrl]
}
