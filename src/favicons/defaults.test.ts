import { describe, expect, it } from 'bun:test'
import type { DiscoverEnrichFn, DiscoverUriEntry } from '../common/types.js'
import { discoverUrisFromPlatform } from '../common/uris/platform/index.js'
import { defaultPlatformOptions } from './defaults.js'

// Names every ref a handler returns as an icon, so a page any default handler takes finds one.
const enrichFn: DiscoverEnrichFn = (ref) => {
  return [`https://example.com/${ref.platform}.png`]
}

const deprecatedPlatformPages = [
  'https://www.reddit.com/r/programming',
  'https://odysee.com/@alice:3f',
]

describe('defaultPlatformOptions', () => {
  it.each(deprecatedPlatformPages)('should find no icon for %s', async (baseUrl) => {
    const options = {
      ...defaultPlatformOptions,
      baseUrl,
      enrichFn,
    }
    const expected: Array<DiscoverUriEntry> = []

    expect(await discoverUrisFromPlatform('', undefined, options)).toEqual(expected)
  })
})
