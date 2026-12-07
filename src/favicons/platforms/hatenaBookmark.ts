import { hatenaBookmark } from 'urlatlas'
import { hatenaBookmark as hatenaBookmarkFavicons } from 'urlatlas/favicons'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { isSuccessfulStatus } from '../../common/utils.js'
import type { FaviconEnricher } from '../types.js'
import { createStatusError } from '../utils.js'

const platform = 'hatenaBookmark'

export const hatenaBookmarkHandler: PlatformHandler = {
  match: (url) => {
    return hatenaBookmark.pages.readUrl(url)?.key === 'user'
  },

  resolve: (url) => {
    const page = hatenaBookmark.pages.readUrl(url)

    if (page?.key !== 'user') {
      return []
    }

    return [{ platform, id: page.values.username, url }]
  },
}

// The avatar address looks the same for every ID, so only the redirect a HEAD request follows
// tells a real icon from the default one.
export const hatenaBookmarkEnricher: FaviconEnricher = async (ref, context) => {
  if (ref.platform !== platform) {
    return
  }

  const values = { username: ref.id }
  const avatarUrl = hatenaBookmarkFavicons.getFaviconUrl('icon', { values })

  if (!avatarUrl) {
    return []
  }

  const response = await context.fetchFn(avatarUrl, { method: 'HEAD' })

  if (
    response.status === 404 ||
    hatenaBookmarkFavicons.readUrl(response.url)?.key === 'placeholder'
  ) {
    return []
  }

  if (!isSuccessfulStatus(response.status)) {
    throw createStatusError(response)
  }

  return [avatarUrl]
}
