import type { DiscoverOnErrorFn, ResolveUrlFn } from '../../common/types.js'
import { discoverUrisFromHtml } from '../../common/uris/html/index.js'
import type { HubResult } from '../discover/types.js'
import { toHubResults } from '../utils.js'

const hubSelector = [{ rel: 'hub' }]
const selfSelector = [{ rel: 'self' }]

const htmlOptions = {
  anchorUris: [],
  anchorIgnoredUris: [],
  anchorLabels: [],
}

export const discoverHubsFromHtml = (
  content: string,
  baseUrl: string,
  resolveUrlFn: ResolveUrlFn,
  onError?: DiscoverOnErrorFn,
): Array<HubResult> => {
  const options = { ...htmlOptions, baseUrl, resolveUrlFn }
  const hubUris = discoverUrisFromHtml(content, { ...options, linkSelectors: hubSelector })

  if (hubUris.length === 0) {
    return []
  }

  const selfUris = discoverUrisFromHtml(content, { ...options, linkSelectors: selfSelector })

  return toHubResults(hubUris, selfUris[0], baseUrl, resolveUrlFn, onError)
}
