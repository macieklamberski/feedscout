import {
  archiveExtensions,
  audioExtensions,
  codeExtensions,
  documentExtensions,
  flashExtensions,
  fontExtensions,
  installerExtensions,
  subtitleExtensions,
  videoExtensions,
} from 'trousse'
import {
  composeDiscoverHooks,
  defaultFetchFn,
  defaultResolveSiteUrlFn,
} from '../common/discover/defaults.js'
import { discover } from '../common/discover/index.js'
import { reportOnce } from '../common/discover/utils.js'
import type { DiscoverEnrichFn, DiscoverInput, DiscoverResult } from '../common/types.js'
import {
  defaultFeedOptions,
  defaultGuessOptions,
  defaultHeadersOptions,
  defaultHtmlOptions,
  defaultPlatformOptions,
} from './defaults.js'
import { createEnrichFaviconFn } from './enrich.js'
import { defaultExtractFn } from './extractors.js'
import type { DiscoverFaviconsOptions, FaviconResult } from './types.js'

const acceptHeader =
  'image/avif, image/webp, image/png, image/svg+xml, image/x-icon, image/*;q=0.8, */*;q=0.1'

const ignoredExtensions = [
  ...archiveExtensions,
  ...audioExtensions,
  ...codeExtensions,
  ...documentExtensions,
  ...flashExtensions,
  ...fontExtensions,
  ...installerExtensions,
  ...subtitleExtensions,
  ...videoExtensions,
]

export const discoverFavicons = <TValid extends FaviconResult = FaviconResult>(
  input: DiscoverInput,
  options: DiscoverFaviconsOptions<TValid> = {},
): Promise<Array<DiscoverResult<TValid>>> => {
  const { enrichFn, ...discoverOptions } = options
  const fetchFn = options.fetchFn ?? defaultFetchFn
  const { repairUrl, resolveUrl } = composeDiscoverHooks({
    ...options,
    onError: reportOnce(options.onError),
  })

  // The built-in enrichers run with discovery's own fetch unless the consumer turns them off.
  const getEnrichFn = (): DiscoverEnrichFn | undefined => {
    if (enrichFn === false) {
      return
    }

    // The composed hooks report a throw to onError, which the enrich function does not take.
    return (
      enrichFn ??
      createEnrichFaviconFn({ fetchFn, repairUrlFn: repairUrl, resolveUrlFn: resolveUrl })
    )
  }

  return discover<TValid>(
    input,
    {
      ...discoverOptions,
      methods: options.methods ?? ['platform', 'feed', 'html', 'headers', 'guess'],
      fetchFn,
      extractFn: options.extractFn ?? defaultExtractFn,
      resolveSiteUrlFn: options.resolveSiteUrlFn ?? defaultResolveSiteUrlFn,
      ignoredExtensions,
      acceptHeader,
    },
    {
      platform: {
        ...defaultPlatformOptions,
        enrichFn: getEnrichFn(),
      },
      feed: defaultFeedOptions,
      html: defaultHtmlOptions,
      headers: defaultHeadersOptions,
      guess: defaultGuessOptions,
    },
  )
}
