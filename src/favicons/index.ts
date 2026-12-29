import {
  archiveExtensions,
  audioExtensions,
  codeExtensions,
  documentExtensions,
  flashExtensions,
  fontExtensions,
  installerExtensions,
  isObject,
  subtitleExtensions,
  videoExtensions,
} from 'trousse'
import {
  composeMethodHooks,
  defaultFetchFn,
  defaultResolveSiteUrlFn,
} from '../common/discover/defaults.js'
import { discover } from '../common/discover/index.js'
import type { DiscoverEnrichFn, DiscoverInput, DiscoverResult } from '../common/types.js'
import {
  defaultFeedOptions,
  defaultGuessOptions,
  defaultHeadersOptions,
  defaultHtmlOptions,
  defaultPlatformOptions,
} from './defaults.js'
import { createRunEnrichFaviconFn } from './enrich.js'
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
  const methods = options.methods ?? ['platform', 'feed', 'html', 'headers', 'guess']
  // The enrichers belong to the Platform method, so the hooks set on it reach them too.
  const platformOptions = Array.isArray(methods) ? undefined : methods.platform
  const { repairUrl, unrepaired } = composeMethodHooks(
    options,
    isObject(platformOptions) ? platformOptions : {},
  )
  const answeredUrls: Array<string> = []

  // The built-in enrichers run with discovery's own fetch unless the consumer turns them off.
  const getEnrichFn = (): DiscoverEnrichFn | undefined => {
    if (enrichFn === false) {
      return
    }

    // The composed hooks report a throw to onError, which the enrich function does not take.
    return (
      enrichFn ??
      createRunEnrichFaviconFn(
        { fetchFn, repairUrlFn: repairUrl, resolveUrlFn: unrepaired.resolveUrl },
        answeredUrls,
      )
    )
  }

  return discover<TValid>(
    input,
    {
      ...discoverOptions,
      methods,
      fetchFn,
      answeredUrls,
      extractFn: options.extractFn ?? defaultExtractFn,
      resolveSiteUrlFn: options.resolveSiteUrlFn ?? defaultResolveSiteUrlFn,
      ignoredExtensions,
      acceptHeader,
      // A site can redirect an icon to a storage url that stops working within minutes.
      keepAskedUrl: true,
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
