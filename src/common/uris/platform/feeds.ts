import { decodeSegment, getPathSegments, isString, parseUrl } from 'trousse'
import type { DiscoverUriEntry, DiscoverUriHint, UriEntry } from '../../types.js'
import { composeHint } from '../../utils.js'

// A value left undefined is no value, so the row it would fill is skipped. A list fills a row's
// exploded placeholder, such as `{/base*}`, and a map fills an exploded query, such as `{?query*}`.
export type PlatformFeedParams = Record<
  string,
  string | Array<string> | Record<string, string | Array<string>> | undefined
>

// An install a page names on its own origin or another, as the scheme, host and base path a feed
// build takes.
export type PlatformSite = { scheme: string; host: string; base: Array<string> }

// A build names its values apart from the format and variant, since a template can name a value
// `format`.
export type PlatformFeedOptions = {
  values?: PlatformFeedParams
  // Each value as the page URL wrote it, keyed as in `values`, so a `+` or `%2B` keeps its spelling.
  rawValues?: PlatformFeedParams
  format?: DiscoverUriHint['format']
  variant?: string
}

// A table's methods take only the keys of its feeds, so a key the table does not hold fails the
// typecheck.
export type PlatformFeedTable<Key extends string = string> = {
  getFeedUrl: (key: Key, options?: PlatformFeedOptions) => string | undefined
  getFeedEntry: (key: Key, options?: PlatformFeedOptions) => DiscoverUriEntry | undefined
  getFeedSpellings: (key: Key, options?: PlatformFeedOptions) => DiscoverUriEntry | undefined
  getFeedHint: (url: string) => DiscoverUriHint | undefined
  forSite: (
    url: string,
  ) => Pick<PlatformFeedTable<Key>, 'getFeedUrl' | 'getFeedEntry' | 'getFeedSpellings'> | undefined
}

// A urlatlas table, written out here, since the build reads no types from a package that ships
// its source.
type UnlabelledHint = Omit<DiscoverUriHint, 'label'>

type UnlabelledEntry = {
  uri: UriEntry
  hint: UnlabelledHint
}

type UnlabelledFeedTable<Key extends string> = {
  platform: string
  rows: Array<{ key: string }>
  getFeedUrl: PlatformFeedTable<Key>['getFeedUrl']
  getFeedEntry: (key: Key, options?: PlatformFeedOptions) => UnlabelledEntry | undefined
  getFeedSpellings: (key: Key, options?: PlatformFeedOptions) => UnlabelledEntry | undefined
  getFeedHint: (url: string) => UnlabelledHint | undefined
  forSite: (
    url: string,
  ) =>
    | Pick<UnlabelledFeedTable<Key>, 'getFeedUrl' | 'getFeedEntry' | 'getFeedSpellings'>
    | undefined
}

type SiteReadOptions = { isAnyHost?: boolean; base?: string }

type SiteMatch = { values: { scheme: string; host: string; base?: Array<string> } }

type SitePages = {
  readUrl: (url: string, options?: SiteReadOptions) => SiteMatch | undefined
}

// The install root a page names, read by the platform's own pages table with its whole path as
// the base.
export const readPlatformSite = (pages: SitePages, url: string): PlatformSite | undefined => {
  const site = pages.readUrl(url, { isAnyHost: true, base: parseUrl(url)?.pathname })

  if (!site) {
    return
  }

  const { scheme, host, base = [] } = site.values

  return { scheme, host, base }
}

// A urlatlas hint carries no label, since the labels are this package's.
export const withHintLabel = (hint: UnlabelledHint | undefined): DiscoverUriHint | undefined => {
  if (!hint) {
    return
  }

  return composeHint(hint.key, hint.format)
}

const withEntryLabel = (entry: UnlabelledEntry | undefined): DiscoverUriEntry | undefined => {
  if (!entry) {
    return
  }

  return { uri: entry.uri, hint: composeHint(entry.hint.key, entry.hint.format) }
}

// ponytail: urlatlas tables take a site as scheme, host and base, where feedintel took one root
// string. The handlers still pass the root, so it is split here until each reads its page values
// from urlatlas, and this goes with the last one.
const splitRoot = (options: PlatformFeedOptions | undefined): PlatformFeedOptions | undefined => {
  const { root, ...rest } = options?.values ?? {}
  const parsedRoot = isString(root) ? parseUrl(root) : undefined

  if (!parsedRoot) {
    return options
  }

  const rawBase = getPathSegments(parsedRoot)
  const base = rawBase.map((segment) => decodeSegment(segment) ?? segment)

  return {
    ...options,
    values: { ...rest, scheme: parsedRoot.protocol.slice(0, -1), host: parsedRoot.host, base },
    rawValues: { base: rawBase, ...options?.rawValues },
  }
}

// The hint key of every feed of every table defined, so a test can ask each for its label.
export const hintKeys = new Set<string>()

export const withHintLabels = <Key extends string>(
  table: UnlabelledFeedTable<Key>,
): PlatformFeedTable<Key> => {
  for (const row of table.rows) {
    hintKeys.add(`${table.platform}:${row.key}`)
  }

  const wrap = (
    source: Pick<UnlabelledFeedTable<Key>, 'getFeedUrl' | 'getFeedEntry' | 'getFeedSpellings'>,
  ): Pick<PlatformFeedTable<Key>, 'getFeedUrl' | 'getFeedEntry' | 'getFeedSpellings'> => {
    return {
      getFeedUrl: (key, options) => {
        return source.getFeedUrl(key, splitRoot(options))
      },
      getFeedEntry: (key, options) => {
        return withEntryLabel(source.getFeedEntry(key, splitRoot(options)))
      },
      getFeedSpellings: (key, options) => {
        return withEntryLabel(source.getFeedSpellings(key, splitRoot(options)))
      },
    }
  }

  return {
    ...wrap(table),
    getFeedHint: (url) => withHintLabel(table.getFeedHint(url)),
    forSite: (url) => {
      const pageTable = table.forSite(url)

      if (!pageTable) {
        return
      }

      return wrap(pageTable)
    },
  }
}
