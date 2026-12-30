import { discoverUrisFromHeaders } from '../../common/uris/headers/index.js'
import type { HubResult } from '../discover/types.js'
import { type HubMethodOptions, toHubResults } from '../utils.js'

const hubSelector = [{ rel: 'hub' }]
const selfSelector = [{ rel: 'self' }]

export const discoverHubsFromHeaders = (
  headers: Headers,
  { baseUrl, topicUrl = baseUrl, resolveUrlFn }: HubMethodOptions,
): Array<HubResult> => {
  const hubUris = discoverUrisFromHeaders(headers, { linkSelectors: hubSelector })

  if (hubUris.length === 0) {
    return []
  }

  const selfUris = discoverUrisFromHeaders(headers, { linkSelectors: selfSelector })

  return toHubResults(hubUris, selfUris, { baseUrl, topicUrl, resolveUrlFn })
}
