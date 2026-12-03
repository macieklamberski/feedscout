import { v2ex } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Discoverable without handler.

export type V2exUrl =
  | { kind: 'node'; node: string }
  | { kind: 'member'; username: string }
  | { kind: 'tab'; tab: string }
  | { kind: 'home' }

const feeds = withHintLabels(v2ex.feeds)

export const parseV2exUrl = (url: string): V2exUrl | undefined => {
  const page = v2ex.pages.readUrl(url)

  if (!page) {
    return
  }

  if (page.key === 'node') {
    return { kind: 'node', node: page.values.node }
  }

  if (page.key === 'member') {
    return { kind: 'member', username: page.values.username }
  }

  if (page.key === 'tab') {
    return { kind: 'tab', tab: page.values.tab }
  }

  return { kind: 'home' }
}

export const v2exHandler: PlatformHandler = {
  match: (url) => {
    return parseV2exUrl(url) !== undefined
  },

  resolve: (url) => {
    const parsed = parseV2exUrl(url)

    if (!parsed) {
      return []
    }

    const rawValues = v2ex.pages.readUrl(url)?.rawValues

    // The index feed needs no value from the page, so every page builds it after its own feeds.
    if (parsed.kind === 'node') {
      return [
        feeds.getFeedEntry('node', { values: { node: parsed.node }, rawValues }),
        feeds.getFeedEntry('index'),
      ]
    }

    if (parsed.kind === 'member') {
      return [
        feeds.getFeedEntry('member', { values: { username: parsed.username }, rawValues }),
        feeds.getFeedEntry('index'),
      ]
    }

    if (parsed.kind === 'tab') {
      return [
        feeds.getFeedEntry('tab', { values: { tab: parsed.tab }, rawValues }),
        feeds.getFeedEntry('index'),
      ]
    }

    return [feeds.getFeedEntry('index')]
  },

  getFeedHint: feeds.getFeedHint,
}
