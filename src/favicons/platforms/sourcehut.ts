import { isAnyOf } from 'trousse'
import { sourcehut } from 'urlatlas'
import { sourcehut as sourcehutIcons } from 'urlatlas/icons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { getResponseText } from '../../common/utils/fetch.js'
import { getReadLink, getResponseReadLink, type ReadLinkFn } from '../../common/utils/links.js'
import { findElement, hasClass, readLinkAttribute } from '../../common/utils/pages.js'
import type { FaviconEnricher } from '../types.js'

const platform = 'sourcehut'

// A user without an avatar gets no `img.avatar` on the page.
const parseAvatar = (html: string, readLink: ReadLinkFn): Array<string> => {
  const avatar = findElement(html, (element) => {
    return (
      element.name === 'img' &&
      hasClass(element, 'avatar') &&
      readLinkAttribute(element, 'src', readLink) !== undefined
    )
  })
  const src = readLinkAttribute(avatar, 'src', readLink)

  if (!src) {
    return []
  }

  return [sourcehutIcons.getMainUrl(src) ?? src]
}

export const sourcehutHandler: PlatformHandler = {
  // A project page carries no avatar, and its README images are not the owner's icon.
  match: (url) => {
    return isAnyOf(sourcehut.pages.readUrl(url)?.key, ['user', 'repo'])
  },

  resolve: (url, { content, ...context } = {}) => {
    const page = sourcehut.pages.readUrl(url)

    if (!page || page.key === 'project') {
      return []
    }

    // A repository page carries no avatar, while its owner's page does.
    if (page.key === 'repo') {
      return [{ platform, id: page.values.owner, url }]
    }

    if (!content) {
      return []
    }

    return parseAvatar(content, getReadLink(url, context)).map((uri) => ({ uri }))
  },
}

export const sourcehutEnricher: FaviconEnricher = async (ref, context) => {
  if (ref.platform !== platform) {
    return
  }

  // The user page on sr.ht carries the same avatar as on git.sr.ht.
  const userUrl = sourcehut.pages.buildUrl('user', { owner: ref.id })

  if (!userUrl) {
    return []
  }

  const response = await context.fetchFn(userUrl)

  return parseAvatar(getResponseText(response), getResponseReadLink(response, context))
}
