import { isNonEmptyString, parseJson } from 'trousse'
import { ameblo } from 'urlatlas'
import { ameblo as amebloFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink } from '../../common/utils.js'

const initDataPrefix = 'window.INIT_DATA='

type AmebloInitData = {
  bloggerState?: { bloggerMap?: Record<string, { profile?: { image_filepath?: unknown } }> }
}

const getProfileImage = (initData: string, username: string): unknown => {
  const blogger = parseJson<AmebloInitData>(initData)?.bloggerState?.bloggerMap?.[username]

  return blogger?.profile?.image_filepath
}

export const amebloHandler: PlatformHandler = {
  match: (url) => {
    return ameblo.pages.readUrl(url) !== undefined
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
    if (!content) {
      return []
    }

    const username = ameblo.pages.readUrl(url)?.values.username
    const start = content.indexOf(initDataPrefix)
    // The same inline script assigns more globals right after INIT_DATA.
    const end = content.indexOf(';window.', start)

    if (!username || start === -1 || end === -1) {
      return []
    }

    const value = getProfileImage(content.slice(start + initDataPrefix.length, end), username)

    if (!isNonEmptyString(value)) {
      return []
    }

    const image = createReadLink(url, resolveUrlFn)(value)

    if (!image || amebloFavicons.readUrl(image)?.key === 'placeholder') {
      return []
    }

    // The uploaded profile image keeps its original aspect ratio, and the main favicon URL asks
    // the image server for a square crop.
    return [{ uri: amebloFavicons.getMainFaviconUrl(image) ?? image }]
  },
}
