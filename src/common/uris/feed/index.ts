import { parseFeed } from 'feedsmith'
import { isPresent, trimArray } from 'trousse'
import { resolveFeedBaseUrl } from '../../discover/utils.js'
import type { ResolveUrlFn } from '../../types.js'
import type { FeedMethodOptions } from './types.js'

// The Feed method on a feed url the hooks already read. With no base a relative link has nothing to
// resolve against, so the links stay as written.
export const readFeedUris = (
  content: string,
  options: FeedMethodOptions,
  resolveUrlFn: ResolveUrlFn,
  baseUrl: string | undefined,
): Array<string> => {
  try {
    const parsed = parseFeed(content)
    const uris = trimArray(options.extractUrls(parsed) ?? []) ?? []
    const base = resolveFeedBaseUrl(parsed, baseUrl, resolveUrlFn)

    if (!base) {
      return uris
    }

    return uris.map((uri) => resolveUrlFn(uri, base)).filter(isPresent)
  } catch {}

  return []
}

export const discoverUrisFromFeed = (
  content: string,
  options: FeedMethodOptions,
): Array<string> => {
  try {
    const result = parseFeed(content)
    const urls = options.extractUrls(result) ?? []

    return trimArray(urls) ?? []
  } catch {}

  return []
}
