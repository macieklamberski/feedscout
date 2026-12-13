import { isPresent } from 'trousse'
import { resolveDiscoveredUri } from '../common/discover/utils.js'
import type { DiscoverOnErrorFn, DiscoverResolveUrlFn } from '../common/types.js'
import type { HubResult } from './discover/types.js'

// A hub is announced for the document's self URL, or for the document itself when it names none.
// A self URL that resolves to nothing drops the hubs, since their topic is unknown.
export const toHubResults = (
  hubUris: Array<string>,
  selfUri: string | undefined,
  baseUrl: string,
  resolveUrlFn: DiscoverResolveUrlFn,
  onError?: DiscoverOnErrorFn,
): Array<HubResult> => {
  const resolve = (uri: string): string | undefined => {
    return resolveDiscoveredUri(uri, resolveUrlFn, baseUrl, onError)
  }

  const topic = selfUri ? resolve(selfUri) : baseUrl

  if (!topic) {
    return []
  }

  return hubUris
    .map(resolve)
    .filter(isPresent)
    .map((hub) => ({ hub, topic }))
}
