import { createAcceptHeader, feedMimeTypes, genericFeedMimeTypes } from 'trousse'
import {
  composeLinkResolveUrlFn,
  composeResolveUrlFn,
  defaultFetchFn,
  defaultIgnoredExtensions,
} from '../common/discover/defaults.js'
import { discover } from '../common/discover/index.js'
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
  const resolveUrlFn = composeResolveUrlFn(options)
  const linkResolveUrlFn = composeLinkResolveUrlFn(options)

  return discover<TValid>(
    input,
    {
      ...options,
      methods: options.methods ?? ['platform', 'html', 'headers', 'guess'],
      fetchFn: options.fetchFn ?? defaultFetchFn,
      extractFn: options.extractFn ?? createExtractFn(resolveUrlFn),
      resolveUrlFn,
      ignoredExtensions: defaultIgnoredExtensions,
      acceptHeader,
      // No resolveSiteUrlFn — feeds discoverer early-returns in extractFn before site resolution.
    },
    {
      platform: {
        ...defaultPlatformOptions,
        matchUrlFn: options.matchUrlFn,
        resolveUrlFn: linkResolveUrlFn,
      },
      html: { ...defaultHtmlOptions, resolveUrlFn: linkResolveUrlFn },
      headers: defaultHeadersOptions,
      guess: { ...defaultGuessOptions, resolveUrlFn: linkResolveUrlFn },
    },
  )
}
