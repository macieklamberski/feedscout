import { isPresent } from 'trousse'
import type { ResolveUrlFn } from '../common/types.js'
import type { HubResult } from './discover/types.js'

// A hub is announced for the document's self URL, or for the document itself when it names none.
// A self URL that resolves to nothing drops the hubs, since their topic is unknown.
// A uri a method already repaired takes a resolveUrlFn that skips repair, which is not idempotent.
export const toHubResults = (
  hubUris: Array<string>,
  selfUri: string | undefined,
  baseUrl: string,
  resolveUrlFn: ResolveUrlFn,
): Array<HubResult> => {
  const resolve = (uri: string): string | undefined => {
    return resolveUrlFn(uri, baseUrl)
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
