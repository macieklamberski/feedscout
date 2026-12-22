import type { ResolveUrlFn } from '../../common/types.js'
import { readHtmlLinks, readHtmlUris } from '../../common/uris/html/index.js'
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
): Array<HubResult> => {
  const hubOptions = { ...htmlOptions, baseUrl, linkSelectors: hubSelector }
  const selfOptions = { ...htmlOptions, baseUrl, linkSelectors: selfSelector }
  const hubUris = readHtmlUris(content, hubOptions, resolveUrlFn)

  if (hubUris.length === 0) {
    return []
  }

  const selfUris = readHtmlUris(content, selfOptions, resolveUrlFn)

  // A self link the caller's hooks refuse leaves the hubs with no known topic.
  if (selfUris.length === 0 && readHtmlLinks(content, selfOptions).uris.length > 0) {
    return []
  }

  return toHubResults(hubUris, selfUris[0], baseUrl, resolveUrlFn)
}
