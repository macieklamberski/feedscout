import { parseJson } from 'trousse'
import { applePodcasts } from 'urlatlas'
import type { PlatformHandler } from '../../common/uris/platform/types.js'
import { composeHint } from '../../common/utils.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: podcast.

export type ApplePodcastsPage = { kind: 'podcast'; feedUrl: string }

const feedUrlRegex = /"feedUrl"\s*:\s*"([^"]+)"/

// The value is a JSON string, which may write `/` as `\/` and `&` as `\u0026`.
const extractFeedUrlFromContent = (content: string): string | undefined => {
  const value = feedUrlRegex.exec(content)?.[1]

  if (!value) {
    return
  }

  return parseJson<string>(`"${value}"`) ?? value
}

export const getApplePodcastsPage = (
  url: string,
  content: string | undefined,
): ApplePodcastsPage | undefined => {
  if (applePodcasts.pages.readUrl(url)?.key !== 'podcast' || !content) {
    return
  }

  const feedUrl = extractFeedUrlFromContent(content)

  if (!feedUrl) {
    return
  }

  return { kind: 'podcast', feedUrl }
}

export const applePodcastsHandler: PlatformHandler = {
  match: (url) => {
    return applePodcasts.pages.readUrl(url)?.key === 'podcast'
  },

  resolve: (url, { content } = {}) => {
    const page = getApplePodcastsPage(url, content)

    if (!page) {
      return []
    }

    return [{ uri: page.feedUrl, hint: composeHint('apple-podcasts:podcast') }]
  },
}
