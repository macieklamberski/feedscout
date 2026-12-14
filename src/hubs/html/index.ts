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

const hasSelfLink = (content: string): boolean => {
  return discoverUrisFromHtml(content, { ...htmlOptions, linkSelectors: selfSelector }).length > 0
}

// The HTML method repairs and resolves every link it returns, so its URLs go through no hook again.
const keepUrlFn: ResolveUrlFn = (url) => url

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

  // A self link the caller's hooks refuse leaves the hubs with no known topic.
  if (selfUris.length === 0 && hasSelfLink(content)) {
    return []
  }

  return toHubResults(hubUris, selfUris[0], baseUrl, keepUrlFn, onError)
}
