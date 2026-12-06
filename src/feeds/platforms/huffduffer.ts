import { huffduffer } from 'urlatlas'
import { withHintLabels } from '../../common/uris/platform/feeds.js'
import type { PlatformHandler } from '../../common/uris/platform/types.js'

// Discoverability: Partially discoverable without handler.
// Generic finds: huffduffs.
// Handler needed for: new, popular, related.

const feeds = withHintLabels(huffduffer.feeds)

export const huffdufferHandler: PlatformHandler = {
  match: (url) => {
    return huffduffer.pages.readUrl(url) !== undefined
  },

  resolve: (url) => {
    const page = huffduffer.pages.readUrl(url)

    if (!page) {
      return []
    }

    // The new and popular lists need no value from the page, so every page builds them after its
    // own feeds.
    if (page.key === 'home') {
      return [
        feeds.getFeedEntry('new', { format: 'rss' }),
        feeds.getFeedEntry('new', { format: 'atom' }),
        feeds.getFeedEntry('new', { format: 'json' }),
        feeds.getFeedEntry('popular', { format: 'rss' }),
        feeds.getFeedEntry('popular', { format: 'atom' }),
        feeds.getFeedEntry('popular', { format: 'json' }),
      ]
    }

    if (page.key === 'popular') {
      return [
        feeds.getFeedEntry('popular', { format: 'rss' }),
        feeds.getFeedEntry('popular', { format: 'atom' }),
        feeds.getFeedEntry('popular', { format: 'json' }),
        feeds.getFeedEntry('new', { format: 'rss' }),
        feeds.getFeedEntry('new', { format: 'atom' }),
        feeds.getFeedEntry('new', { format: 'json' }),
      ]
    }

    if (page.key === 'search') {
      if (!page.values.query) {
        return [
          feeds.getFeedEntry('new', { format: 'rss' }),
          feeds.getFeedEntry('new', { format: 'atom' }),
          feeds.getFeedEntry('new', { format: 'json' }),
          feeds.getFeedEntry('popular', { format: 'rss' }),
          feeds.getFeedEntry('popular', { format: 'atom' }),
          feeds.getFeedEntry('popular', { format: 'json' }),
        ]
      }

      return [
        feeds.getFeedEntry('search', {
          values: page.values,
          rawValues: page.rawValues,
          format: 'rss',
        }),
        feeds.getFeedEntry('search', {
          values: page.values,
          rawValues: page.rawValues,
          format: 'atom',
        }),
        feeds.getFeedEntry('search', {
          values: page.values,
          rawValues: page.rawValues,
          format: 'json',
        }),
        feeds.getFeedEntry('new', { format: 'rss' }),
        feeds.getFeedEntry('new', { format: 'atom' }),
        feeds.getFeedEntry('new', { format: 'json' }),
        feeds.getFeedEntry('popular', { format: 'rss' }),
        feeds.getFeedEntry('popular', { format: 'atom' }),
        feeds.getFeedEntry('popular', { format: 'json' }),
      ]
    }

    if (page.key === 'collective') {
      return [
        feeds.getFeedEntry('collective', {
          values: page.values,
          rawValues: page.rawValues,
          format: 'rss',
        }),
        feeds.getFeedEntry('collective', {
          values: page.values,
          rawValues: page.rawValues,
          format: 'atom',
        }),
        feeds.getFeedEntry('collective', {
          values: page.values,
          rawValues: page.rawValues,
          format: 'json',
        }),
        feeds.getFeedEntry('new', { format: 'rss' }),
        feeds.getFeedEntry('new', { format: 'atom' }),
        feeds.getFeedEntry('new', { format: 'json' }),
        feeds.getFeedEntry('popular', { format: 'rss' }),
        feeds.getFeedEntry('popular', { format: 'atom' }),
        feeds.getFeedEntry('popular', { format: 'json' }),
      ]
    }

    if (page.key === 'profile') {
      return [
        feeds.getFeedEntry('huffduffs', {
          values: page.values,
          rawValues: page.rawValues,
          format: 'rss',
        }),
        feeds.getFeedEntry('huffduffs', {
          values: page.values,
          rawValues: page.rawValues,
          format: 'atom',
        }),
        feeds.getFeedEntry('huffduffs', {
          values: page.values,
          rawValues: page.rawValues,
          format: 'json',
        }),
        feeds.getFeedEntry('new', { format: 'rss' }),
        feeds.getFeedEntry('new', { format: 'atom' }),
        feeds.getFeedEntry('new', { format: 'json' }),
        feeds.getFeedEntry('popular', { format: 'rss' }),
        feeds.getFeedEntry('popular', { format: 'atom' }),
        feeds.getFeedEntry('popular', { format: 'json' }),
      ]
    }

    if (page.key === 'related') {
      return [
        feeds.getFeedEntry('related', {
          values: page.values,
          rawValues: page.rawValues,
          format: 'rss',
        }),
        feeds.getFeedEntry('related', {
          values: page.values,
          rawValues: page.rawValues,
          format: 'atom',
        }),
        feeds.getFeedEntry('related', {
          values: page.values,
          rawValues: page.rawValues,
          format: 'json',
        }),
        feeds.getFeedEntry('new', { format: 'rss' }),
        feeds.getFeedEntry('new', { format: 'atom' }),
        feeds.getFeedEntry('new', { format: 'json' }),
        feeds.getFeedEntry('popular', { format: 'rss' }),
        feeds.getFeedEntry('popular', { format: 'atom' }),
        feeds.getFeedEntry('popular', { format: 'json' }),
      ]
    }

    return [
      feeds.getFeedEntry('related', {
        values: page.values,
        rawValues: page.rawValues,
        format: 'rss',
      }),
      feeds.getFeedEntry('related', {
        values: page.values,
        rawValues: page.rawValues,
        format: 'atom',
      }),
      feeds.getFeedEntry('related', {
        values: page.values,
        rawValues: page.rawValues,
        format: 'json',
      }),
      feeds.getFeedEntry('huffduffs', {
        values: page.values,
        rawValues: page.rawValues,
        format: 'rss',
      }),
      feeds.getFeedEntry('huffduffs', {
        values: page.values,
        rawValues: page.rawValues,
        format: 'atom',
      }),
      feeds.getFeedEntry('huffduffs', {
        values: page.values,
        rawValues: page.rawValues,
        format: 'json',
      }),
      feeds.getFeedEntry('new', { format: 'rss' }),
      feeds.getFeedEntry('new', { format: 'atom' }),
      feeds.getFeedEntry('new', { format: 'json' }),
      feeds.getFeedEntry('popular', { format: 'rss' }),
      feeds.getFeedEntry('popular', { format: 'atom' }),
      feeds.getFeedEntry('popular', { format: 'json' }),
    ]
  },

  getFeedHint: feeds.getFeedHint,
}
