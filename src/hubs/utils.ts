import { isNonEmptyString, isPresent } from 'trousse'
import type { ResolveUrlFn } from '../common/types.js'
import type { HubResult } from './discover/types.js'

export type HubMethodOptions = {
  baseUrl: string | undefined // What a relative link resolves against
  topicUrl?: string // The topic of a hub found without a self link, `baseUrl` when left out
  resolveUrlFn: ResolveUrlFn
}

// A hub is announced for the document's self URL, or for the document itself when it names none.
// The first self URL that resolves is the topic, and when none does the hubs are dropped, since
// their topic is unknown. The links are read as written, so each is repaired once, before it is
// joined to the page's <base href>, the feed's xml:base or the document's URL.
export const toHubResults = (
  hubUris: Array<string>,
  selfUris: Array<string>,
  { baseUrl, topicUrl = baseUrl, resolveUrlFn }: HubMethodOptions,
): Array<HubResult> => {
  const resolve = (uri: string): string | undefined => {
    return resolveUrlFn(uri, baseUrl)
  }

  const topic = selfUris.length > 0 ? selfUris.map(resolve).find(isPresent) : topicUrl

  if (!isNonEmptyString(topic)) {
    return []
  }

  return hubUris
    .map(resolve)
    .filter(isPresent)
    .map((hub) => ({ hub, topic }))
}
