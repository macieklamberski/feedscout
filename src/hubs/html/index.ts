import type { ResolveUrlFn } from '../../common/types.js'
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

// The HTML method repairs and resolves every link it returns, so its URLs go through no hook again.
const keepUrlFn: ResolveUrlFn = (url) => url

// Any self link counts, read past every hook, so one the caller's hooks refuse is still seen.
const hasSelfLink = (content: string): boolean => {
  const options = { ...htmlOptions, resolveUrlFn: keepUrlFn, linkSelectors: selfSelector }

  return discoverUrisFromHtml(content, options).length > 0
}

export const discoverHubsFromHtml = (
  content: string,
  baseUrl: string,
  resolveUrlFn: ResolveUrlFn,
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

  return toHubResults(hubUris, selfUris[0], baseUrl, keepUrlFn)
}
