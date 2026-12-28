import type { RepairUrlFn, ResolveUrlFn, UriEntry } from '../../types.js'

export type GuessMethodOptions = {
  baseUrl: string
  repairUrlFn?: RepairUrlFn
  resolveUrlFn?: ResolveUrlFn
  uris: Array<UriEntry>
  additionalBaseUrls?: Array<string>
  // How many directory levels of the base URL's path to also probe with path-style URIs, as
  // `/blog/feed.xml` for a page under `/blog/`. 0 or undefined disables ancestor probing.
  maxAncestorDepth?: number
  // Page HTML scanned for same-origin section links, such as `/blog`, to probe with path-style
  // URIs. Filled automatically from the fetched page during discovery.
  content?: string
  // Path segments that mark a linked page as a content section worth probing, such as "blog".
  sectionNames?: Array<string>
  // Tries the guesses only when no earlier method found a valid result. They then don't count
  // toward `maxUris` and have a limit of their own, 50. Off by default.
  onlyIfNoneFound?: boolean
}
