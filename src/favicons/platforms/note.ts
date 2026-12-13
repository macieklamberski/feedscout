import { isNonEmptyString, parseJson } from 'trousse'
import { note } from 'urlatlas'
import { note as noteFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { createReadLink } from '../../common/utils.js'
import type { FaviconEnricher } from '../types.js'
import { getPointedUrl, parseResponseJson, resolveResponseUrl } from '../utils.js'

const platform = 'note'

// The page payload is a JSON string inside `self.__next_f.push`, so its quotes arrive escaped.
// length: extracts a \u escape of four hex digits
const profileImageUrlRegex = /profileImageUrl\\?":\\?"((?:[^"\\]|\\u[\da-f]{4})+)/i

const getOwner = (url: string): string | undefined => {
  const page = note.pages.readUrl(url)

  if (page?.key === 'note' || page?.key === 'user' || page?.key === 'magazine') {
    return page.values.username
  }
}

const parseProfileImageUrl = (content: string): string | undefined => {
  const match = profileImageUrlRegex.exec(content)

  if (!match?.[1]) {
    return
  }

  // A broken page payload must not hide the creators API, which the ref falls back to.
  return parseJson<string>(`"${match[1]}"`)
}

export const noteHandler: PlatformHandler = {
  match: (url) => {
    return !!getOwner(url)
  },

  resolve: (url, { content, resolveUrlFn } = {}) => {
    const owner = getOwner(url)

    if (!owner) {
      return []
    }

    // A magazine or article page payload describes the magazine or article, not its owner.
    if (note.pages.readUrl(url)?.key === 'user' && content) {
      const src = parseProfileImageUrl(content)
      const profileImageUrl = isNonEmptyString(src)
        ? createReadLink(url, resolveUrlFn)(src)
        : undefined

      if (profileImageUrl) {
        return [{ uri: profileImageUrl }]
      }
    }

    return [{ platform, id: owner, url }]
  },
}

// An unknown creator returns `data` as a string, so it yields no avatar.
export const noteEnricher: FaviconEnricher = async (ref, context) => {
  if (ref.platform !== platform) {
    return
  }

  const api = noteFavicons.getFaviconEntry('api', {
    values: { username: ref.id },
    rawValues: note.pages.readUrl(ref.url)?.rawValues,
  })

  if (!api) {
    return []
  }

  const response = await context.fetchFn(api.uri)
  const value = getPointedUrl(parseResponseJson(response), api.pointers)
  const profileImageUrl = resolveResponseUrl(value, response, context)

  if (!profileImageUrl) {
    return []
  }

  return [profileImageUrl]
}
