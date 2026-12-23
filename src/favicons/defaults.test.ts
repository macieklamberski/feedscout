import { describe, expect, it } from 'bun:test'
import type { DiscoverEnrichFn, DiscoverUriEntry } from '../common/types.js'
import { discoverUrisFromPlatform } from '../common/uris/platform/index.js'
import { defaultPlatformOptions } from './defaults.js'

// Names every ref a handler returns as an icon, so a page any default handler takes finds one.
const enrichFn: DiscoverEnrichFn = (ref) => {
  return [`https://example.com/${ref.platform}.png`]
}

describe('defaultPlatformOptions', () => {
  it('should find no icon for a page of a deprecated platform', async () => {
    const options = {
      ...defaultPlatformOptions,
      baseUrl: 'https://www.reddit.com/r/programming',
      enrichFn,
    }
    const expected: Array<DiscoverUriEntry> = []

    expect(await discoverUrisFromPlatform('', undefined, options)).toEqual(expected)
  })
})
