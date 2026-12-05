import { isAnyOf } from 'trousse'
import { sourcehut } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Not discoverable without handler.
// Handler needed for: commits, refs.

export type SourcehutUrl =
  | { kind: 'user'; owner: string }
  | { kind: 'repo'; owner: string; repo: string }
  | { kind: 'project'; owner: string; project: string }

export const hosts = sourcehut.hosts.exact

const feeds = withHintLabels(sourcehut.feeds)

export const parseSourcehutUrl = (url: string): SourcehutUrl | undefined => {
  const page = sourcehut.pages.readUrl(url)

  if (page?.key === 'repo') {
    return { kind: 'repo', owner: page.values.owner, repo: page.values.repo }
  }

  if (page?.key === 'project') {
    return { kind: 'project', owner: page.values.owner, project: page.values.project }
  }

  if (page?.key === 'user') {
    return { kind: 'user', owner: page.values.owner }
  }
}

export const sourcehutHandler: PlatformHandler = {
  match: (url) => {
    const kind = parseSourcehutUrl(url)?.kind

    return isAnyOf(kind, ['repo', 'project'])
  },

  resolve: (url) => {
    const parsed = parseSourcehutUrl(url)
    const rawValues = sourcehut.pages.readUrl(url)?.rawValues

    if (parsed?.kind === 'project') {
      return [
        feeds.getFeedEntry('project', {
          values: { owner: parsed.owner, project: parsed.project },
          rawValues,
        }),
      ]
    }

    if (parsed?.kind !== 'repo') {
      return []
    }

    const params = { owner: parsed.owner, repo: parsed.repo }

    return [
      feeds.getFeedEntry('commits', { values: params, rawValues }),
      feeds.getFeedEntry('refs', { values: params, rawValues }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
