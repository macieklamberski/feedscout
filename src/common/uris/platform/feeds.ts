import type { DiscoverUriEntry, DiscoverUriHint, UriEntry } from '../../types.js'
import { parseUrl } from 'trousse'
import { composeHint } from '../../utils.js'

// A value left undefined is no value, so the row it would fill is skipped.
export type PlatformFeedParams = Record<string, string | undefined>

// A table's methods take only the keys of its feeds, so a key the table does not hold fails the
// typecheck.
export type PlatformFeedTable<Key extends string = string> = {
  getFeedUrl: (
    key: Key,
    params?: PlatformFeedParams,
    format?: DiscoverUriHint['format'],
  ) => string | undefined
  getFeedEntry: (
    key: Key,
    params?: PlatformFeedParams,
    format?: DiscoverUriHint['format'],
  ) => DiscoverUriEntry | undefined
  getFeedSpellings: (
    key: Key,
    params?: PlatformFeedParams,
    format?: DiscoverUriHint['format'],
  ) => DiscoverUriEntry | undefined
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
  getFeedEntry: (
    key: Key,
    params?: PlatformFeedParams,
    format?: DiscoverUriHint['format'],
  ) => UnlabelledEntry | undefined
  getFeedSpellings: (
    key: Key,
    params?: PlatformFeedParams,
    format?: DiscoverUriHint['format'],
  ) => UnlabelledEntry | undefined
  getFeedHint: (url: string) => UnlabelledHint | undefined
  forSite: (
    url: string,
  ) =>
    | Pick<UnlabelledFeedTable<Key>, 'getFeedUrl' | 'getFeedEntry' | 'getFeedSpellings'>
    | undefined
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
const splitRoot = (params: PlatformFeedParams | undefined): PlatformFeedParams | undefined => {
  const parsedRoot = params?.root ? parseUrl(params.root) : undefined

  if (!params || !parsedRoot) {
    return params
  }

  const { root, ...rest } = params
  const base = parsedRoot.pathname.split('/').filter(Boolean).map(decodeURIComponent)

  return {
    ...rest,
    scheme: parsedRoot.protocol.slice(0, -1),
    host: parsedRoot.host,
    base: base as unknown as string,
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
      getFeedUrl: (key, params, format) => {
        return source.getFeedUrl(key, splitRoot(params), format)
      },
      getFeedEntry: (key, params, format) => {
        return withEntryLabel(source.getFeedEntry(key, splitRoot(params), format))
      },
      getFeedSpellings: (key, params, format) => {
        return withEntryLabel(source.getFeedSpellings(key, splitRoot(params), format))
      },
    }
  }

  return {
    ...wrap(table),
    getFeedHint: (url) => withHintLabel(table.getFeedHint(url)),
    forSite: (url) => {
      const pageTable = table.forSite(url)

      return pageTable ? wrap(pageTable) : undefined
    },
  }
}
