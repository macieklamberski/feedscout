import { createAcceptHeader, feedMimeTypes, genericFeedMimeTypes } from 'trousse'
import {
  composeDiscoverHooks,
  defaultFetchFn,
  defaultIgnoredExtensions,
} from '../common/discover/defaults.js'
import { discover } from '../common/discover/index.js'
import { reportOnce } from '../common/discover/utils.js'
import type { DiscoverInput, DiscoverOptions, DiscoverResult } from '../common/types.js'
import {
  defaultGuessOptions,
  defaultHeadersOptions,
  defaultHtmlOptions,
  defaultPlatformOptions,
} from './defaults.js'
import { createExtractFn } from './extractors.js'
import type { FeedResult } from './types.js'

const acceptHeader = createAcceptHeader([...feedMimeTypes, ...genericFeedMimeTypes])

export const discoverFeeds = <TValid extends FeedResult = FeedResult>(
  input: DiscoverInput,
  options: DiscoverOptions<TValid, 'platform' | 'html' | 'headers' | 'guess'> = {},
): Promise<Array<DiscoverResult<TValid>>> => {
  // The composed hooks report a throw to onError, which the extractor does not take.
  const { repairUrl, resolveUrl } = composeDiscoverHooks({
    ...options,
    onError: reportOnce(options.onError),
  })

  return discover<TValid>(
    input,
    {
      ...options,
      methods: options.methods ?? ['platform', 'html', 'headers', 'guess'],
      fetchFn: options.fetchFn ?? defaultFetchFn,
      extractFn: options.extractFn ?? createExtractFn(resolveUrl, repairUrl),
      ignoredExtensions: defaultIgnoredExtensions,
      acceptHeader,
      // No resolveSiteUrlFn — feeds discoverer early-returns in extractFn before site resolution.
    },
    {
      platform: defaultPlatformOptions,
      html: defaultHtmlOptions,
      headers: defaultHeadersOptions,
      guess: defaultGuessOptions,
    },
  )
}
