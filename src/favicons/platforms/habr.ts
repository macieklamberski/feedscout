import { habr } from 'urlatlas'
import { habr as habrFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { findDescendant, findElement, hasClass } from '../../common/utils.js'

const getCardClass = (url: string): string | undefined => {
  const page = habr.pages.readUrl(url)

  if (page?.key === 'hub') {
    return 'tm-hub-card__avatar'
  }

  if (page?.key === 'user') {
    return 'user-card'
  }

  // A company article page carries the company card beside the article.
  if (page?.key === 'company' || (page?.key === 'article' && page.values.company)) {
    return 'company-card'
  }
}

const findAvatarSrc = (content: string, cardClass: string): string | undefined => {
  const card = findElement(content, (element) => hasClass(element, cardClass))

  if (!card) {
    return
  }

  const image = findDescendant(card, (element) => element.name === 'img')

  return image?.attribs.src
}

export const habrHandler: PlatformHandler = {
  match: (url) => {
    return getCardClass(url) !== undefined
  },

  resolve: (url, { content } = {}) => {
    const cardClass = getCardClass(url)

    if (!cardClass || !content) {
      return []
    }

    const avatar = findAvatarSrc(content, cardClass)

    if (!avatar || habrFavicons.readUrl(avatar)?.key === 'placeholder') {
      return []
    }

    return [{ uri: avatar }]
  },
}
