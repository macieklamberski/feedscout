import { createAcceptHeader, feedMimeTypes, genericFeedMimeTypes } from 'trousse'
import {
  composeDiscoverHooks,
  defaultFetchFn,
  defaultIgnoredExtensions,
} from '../common/discover/defaults.js'
import { discover } from '../common/discover/index.js'
import type { DiscoverInput, DiscoverResult } from '../common/types.js'
import {
  defaultGuessOptions,
  defaultHeadersOptions,
  defaultHtmlOptions,
  defaultPlatformOptions,
} from './defaults.js'
import { createExtractFn } from './extractors.js'
import type { DiscoverFeedsOptions, FeedResult } from './types.js'

const acceptHeader = createAcceptHeader([...feedMimeTypes, ...genericFeedMimeTypes])

export const discoverFeeds = <TValid extends FeedResult = FeedResult>(
  input: DiscoverInput,
  options: DiscoverFeedsOptions<TValid> = {},
): Promise<Array<DiscoverResult<TValid>>> => {
  const { enrichFn, ...discoverOptions } = options
  // The composed hooks report a throw to onError, which the extractor does not take.
  const { repairUrl, resolveUrl } = composeDiscoverHooks(options)

  return discover<TValid>(
    input,
    {
      ...discoverOptions,
      methods: options.methods ?? ['platform', 'html', 'headers', 'guess'],
      fetchFn: options.fetchFn ?? defaultFetchFn,
      extractFn: options.extractFn ?? createExtractFn(resolveUrl, repairUrl),
      ignoredExtensions: defaultIgnoredExtensions,
      acceptHeader,
      // No resolveSiteUrlFn — feeds discoverer early-returns in extractFn before site resolution.
    },
    {
      // Enrichers call third-party APIs, so they run only when the consumer passes enrichFn.
      platform: { ...defaultPlatformOptions, enrichFn },
      html: defaultHtmlOptions,
      headers: defaultHeadersOptions,
      guess: defaultGuessOptions,
    },
  )
}
