import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { discoverUrisFromPlatform } from '../../common/uris/platform/index.js'
import { defaultPlatformOptions } from '../defaults.js'
import { flickrHandler } from './flickr.js'

const feedsBase = 'https://www.flickr.com/services/feeds'

describe('flickrHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://flickr.com/photos/tags/cats'],
      [true, 'https://flickr.com/Photos/tags/cats'],
      [true, 'https://www.flickr.com/photos/87654321@N07'],
      [false, 'https://www.flickr.com/photos/alice'],
      [true, 'https://www.flickr.com/Photos/87654321@N07'],
      [false, 'https://flickr.com/photos/alice'],
      [true, 'https://www.flickr.com/photos/87654321@N07/favorites'],
      [true, 'https://www.flickr.com/photos/87654321@N07/Favorites'],
      [true, 'https://www.flickr.com/photos/87654321@N07/favorites/page2'],
      [true, 'https://www.flickr.com/photos/87654321@N07/albums'],
      [true, 'https://www.flickr.com/photos/87654321@N07/Albums'],
      [true, 'https://www.flickr.com/photos/87654321@N07/galleries'],
      [true, 'https://www.flickr.com/photos/87654321@N07/Galleries'],
      [true, 'https://www.flickr.com/photos/87654321@N07/53012345678'],
      [true, 'https://www.flickr.com/photos/87654321@N07/albums/72177720335744738'],
      [true, 'https://www.flickr.com/photos/87654321@N07/sets/72177720335744738/'],
      [true, 'https://www.flickr.com/photos/87654321@N07/tags/florida/'],
      [true, 'https://www.flickr.com/groups/42097308@N00/'],
      [true, 'https://www.flickr.com/Groups/42097308@N00/'],
      [false, 'https://www.flickr.com/groups/42097308@n00/pool'],
      [true, 'https://www.flickr.com/groups/42097308@N00/Discuss'],
      [true, 'https://www.flickr.com/groups/42097308@N00/discuss'],
      [false, 'https://www.flickr.com/photos/tags/'],
      [false, 'https://www.flickr.com/photos/Tags/'],
      [false, 'https://www.flickr.com/groups/mygroup'],
      [false, 'https://www.flickr.com'],
      [false, 'https://www.flickr.com/explore'],
      [true, 'https://www.flickr.com/Help/forum/en-us/'],
      [false, 'https://flickr.com.example.com'],
      [false, 'https://example.com/photos/alice'],
      [false, 'not-a-url'],
      [true, 'https://www.flickr.com/help/forum/en-us/'],
      [false, 'https://www.flickr.com/help/forums'],
      [true, 'https://www.flickr.com/photos/12345678@N00'],
      [false, 'https://www.flickr.com/photos/nasacommons'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(flickrHandler.match(url, {})).toBe(expected)
    })
  })

  describe('resolve', () => {
    it('should return https feeds for an http page', () => {
      const value = 'http://flickr.com/photos/tags/rock'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.flickr.com/services/feeds/photos_public.gne?tags=rock',
          hint: { key: 'flickr:tag', label: 'Tag', format: 'atom' },
        },
        {
          uri: 'https://www.flickr.com/services/feeds/photos_public.gne?tags=rock&format=rss_200',
          hint: { key: 'flickr:tag', label: 'Tag', format: 'rss' },
        },
        {
          uri: 'https://www.flickr.com/services/feeds/forums.gne',
          hint: { key: 'flickr:forum', label: 'Forum', format: 'atom' },
        },
        {
          uri: 'https://www.flickr.com/services/feeds/forums.gne?format=rss_200',
          hint: { key: 'flickr:forum', label: 'Forum', format: 'rss' },
        },
        {
          uri: 'https://www.flickr.com/services/feeds/photos_public.gne',
          hint: { key: 'flickr:recent', label: 'Uploads from everyone', format: 'atom' },
        },
        {
          uri: 'https://www.flickr.com/services/feeds/photos_public.gne?format=rss_200',
          hint: { key: 'flickr:recent', label: 'Uploads from everyone', format: 'rss' },
        },
        {
          uri: 'https://www.flickr.com/services/feeds/geo',
          hint: {
            key: 'flickr:recent-geo',
            label: 'Uploads from everyone with location',
            format: 'atom',
          },
        },
        {
          uri: 'https://www.flickr.com/services/feeds/geo?format=rss_200',
          hint: {
            key: 'flickr:recent-geo',
            label: 'Uploads from everyone with location',
            format: 'rss',
          },
        },
      ]

      expect(flickrHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep a tag with & inside the tags query value', () => {
      const value = 'https://www.flickr.com/photos/tags/rock&roll'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.flickr.com/services/feeds/photos_public.gne?tags=rock%26roll',
          hint: { key: 'flickr:tag', label: 'Tag', format: 'atom' },
        },
        {
          uri: 'https://www.flickr.com/services/feeds/photos_public.gne?tags=rock%26roll&format=rss_200',
          hint: { key: 'flickr:tag', label: 'Tag', format: 'rss' },
        },
        {
          uri: `${feedsBase}/forums.gne`,
          hint: { key: 'flickr:forum', label: 'Forum', format: 'atom' },
        },
        {
          uri: `${feedsBase}/forums.gne?format=rss_200`,
          hint: { key: 'flickr:forum', label: 'Forum', format: 'rss' },
        },
        {
          uri: `${feedsBase}/photos_public.gne`,
          hint: { key: 'flickr:recent', label: 'Uploads from everyone', format: 'atom' },
        },
        {
          uri: `${feedsBase}/photos_public.gne?format=rss_200`,
          hint: { key: 'flickr:recent', label: 'Uploads from everyone', format: 'rss' },
        },
        {
          uri: `${feedsBase}/geo`,
          hint: {
            key: 'flickr:recent-geo',
            label: 'Uploads from everyone with location',
            format: 'atom',
          },
        },
        {
          uri: `${feedsBase}/geo?format=rss_200`,
          hint: {
            key: 'flickr:recent-geo',
            label: 'Uploads from everyone with location',
            format: 'rss',
          },
        },
      ]

      expect(flickrHandler.resolve(value, {})).toEqual(expected)
    })

    it('should keep an escaped tag escaped once in the tags query value', () => {
      const value = 'https://www.flickr.com/photos/tags/c%2B%2B'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://www.flickr.com/services/feeds/photos_public.gne?tags=c%2B%2B',
          hint: { key: 'flickr:tag', label: 'Tag', format: 'atom' },
        },
        {
          uri: 'https://www.flickr.com/services/feeds/photos_public.gne?tags=c%2B%2B&format=rss_200',
          hint: { key: 'flickr:tag', label: 'Tag', format: 'rss' },
        },
        {
          uri: `${feedsBase}/forums.gne`,
          hint: { key: 'flickr:forum', label: 'Forum', format: 'atom' },
        },
        {
          uri: `${feedsBase}/forums.gne?format=rss_200`,
          hint: { key: 'flickr:forum', label: 'Forum', format: 'rss' },
        },
        {
          uri: `${feedsBase}/photos_public.gne`,
          hint: { key: 'flickr:recent', label: 'Uploads from everyone', format: 'atom' },
        },
        {
          uri: `${feedsBase}/photos_public.gne?format=rss_200`,
          hint: { key: 'flickr:recent', label: 'Uploads from everyone', format: 'rss' },
        },
        {
          uri: `${feedsBase}/geo`,
          hint: {
            key: 'flickr:recent-geo',
            label: 'Uploads from everyone with location',
            format: 'atom',
          },
        },
        {
          uri: `${feedsBase}/geo?format=rss_200`,
          hint: {
            key: 'flickr:recent-geo',
            label: 'Uploads from everyone with location',
            format: 'rss',
          },
        },
      ]

      expect(flickrHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return tag feed for a tag page', () => {
      const value = 'https://www.flickr.com/photos/tags/cats'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: `${feedsBase}/photos_public.gne?tags=cats`,
          hint: { key: 'flickr:tag', label: 'Tag', format: 'atom' },
        },
        {
          uri: `${feedsBase}/photos_public.gne?tags=cats&format=rss_200`,
          hint: { key: 'flickr:tag', label: 'Tag', format: 'rss' },
        },
        {
          uri: `${feedsBase}/forums.gne`,
          hint: { key: 'flickr:forum', label: 'Forum', format: 'atom' },
        },
        {
          uri: `${feedsBase}/forums.gne?format=rss_200`,
          hint: { key: 'flickr:forum', label: 'Forum', format: 'rss' },
        },
        {
          uri: `${feedsBase}/photos_public.gne`,
          hint: { key: 'flickr:recent', label: 'Uploads from everyone', format: 'atom' },
        },
        {
          uri: `${feedsBase}/photos_public.gne?format=rss_200`,
          hint: { key: 'flickr:recent', label: 'Uploads from everyone', format: 'rss' },
        },
        {
          uri: `${feedsBase}/geo`,
          hint: {
            key: 'flickr:recent-geo',
            label: 'Uploads from everyone with location',
            format: 'atom',
          },
        },
        {
          uri: `${feedsBase}/geo?format=rss_200`,
          hint: {
            key: 'flickr:recent-geo',
            label: 'Uploads from everyone with location',
            format: 'rss',
          },
        },
      ]

      expect(flickrHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return photostream feed for an NSID photostream page', () => {
      const value = 'https://www.flickr.com/photos/87654321@N07/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: `${feedsBase}/photos_public.gne?id=87654321@N07`,
          hint: { key: 'flickr:photos', label: 'Photostream', format: 'atom' },
        },
        {
          uri: `${feedsBase}/photos_public.gne?id=87654321@N07&format=rss_200`,
          hint: { key: 'flickr:photos', label: 'Photostream', format: 'rss' },
        },
        {
          uri: `${feedsBase}/forums.gne`,
          hint: { key: 'flickr:forum', label: 'Forum', format: 'atom' },
        },
        {
          uri: `${feedsBase}/forums.gne?format=rss_200`,
          hint: { key: 'flickr:forum', label: 'Forum', format: 'rss' },
        },
        {
          uri: `${feedsBase}/photos_public.gne`,
          hint: { key: 'flickr:recent', label: 'Uploads from everyone', format: 'atom' },
        },
        {
          uri: `${feedsBase}/photos_public.gne?format=rss_200`,
          hint: { key: 'flickr:recent', label: 'Uploads from everyone', format: 'rss' },
        },
        {
          uri: `${feedsBase}/geo`,
          hint: {
            key: 'flickr:recent-geo',
            label: 'Uploads from everyone with location',
            format: 'atom',
          },
        },
        {
          uri: `${feedsBase}/geo?format=rss_200`,
          hint: {
            key: 'flickr:recent-geo',
            label: 'Uploads from everyone with location',
            format: 'rss',
          },
        },
      ]

      expect(flickrHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return favorites feed for an NSID favorites page', () => {
      const value = 'https://www.flickr.com/photos/87654321@N07/favorites'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: `${feedsBase}/photos_faves.gne?id=87654321@N07`,
          hint: { key: 'flickr:faves', label: 'Favorites', format: 'atom' },
        },
        {
          uri: `${feedsBase}/photos_faves.gne?id=87654321@N07&format=rss_200`,
          hint: { key: 'flickr:faves', label: 'Favorites', format: 'rss' },
        },
        {
          uri: `${feedsBase}/forums.gne`,
          hint: { key: 'flickr:forum', label: 'Forum', format: 'atom' },
        },
        {
          uri: `${feedsBase}/forums.gne?format=rss_200`,
          hint: { key: 'flickr:forum', label: 'Forum', format: 'rss' },
        },
        {
          uri: `${feedsBase}/photos_public.gne`,
          hint: { key: 'flickr:recent', label: 'Uploads from everyone', format: 'atom' },
        },
        {
          uri: `${feedsBase}/photos_public.gne?format=rss_200`,
          hint: { key: 'flickr:recent', label: 'Uploads from everyone', format: 'rss' },
        },
        {
          uri: `${feedsBase}/geo`,
          hint: {
            key: 'flickr:recent-geo',
            label: 'Uploads from everyone with location',
            format: 'atom',
          },
        },
        {
          uri: `${feedsBase}/geo?format=rss_200`,
          hint: {
            key: 'flickr:recent-geo',
            label: 'Uploads from everyone with location',
            format: 'rss',
          },
        },
      ]

      expect(flickrHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the album feeds for an NSID album page', () => {
      const value = 'https://www.flickr.com/photos/87654321@N07/albums/72177720336891667'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: `${feedsBase}/photoset.gne?nsid=87654321@N07&set=72177720336891667`,
          hint: { key: 'flickr:photoset', label: 'Album', format: 'atom' },
        },
        {
          uri: `${feedsBase}/photoset.gne?nsid=87654321@N07&set=72177720336891667&format=rss_200`,
          hint: { key: 'flickr:photoset', label: 'Album', format: 'rss' },
        },
        {
          uri: `${feedsBase}/photos_public.gne?id=87654321@N07`,
          hint: { key: 'flickr:photos', label: 'Photostream', format: 'atom' },
        },
        {
          uri: `${feedsBase}/photos_public.gne?id=87654321@N07&format=rss_200`,
          hint: { key: 'flickr:photos', label: 'Photostream', format: 'rss' },
        },
        {
          uri: `${feedsBase}/forums.gne`,
          hint: { key: 'flickr:forum', label: 'Forum', format: 'atom' },
        },
        {
          uri: `${feedsBase}/forums.gne?format=rss_200`,
          hint: { key: 'flickr:forum', label: 'Forum', format: 'rss' },
        },
        {
          uri: `${feedsBase}/photos_public.gne`,
          hint: { key: 'flickr:recent', label: 'Uploads from everyone', format: 'atom' },
        },
        {
          uri: `${feedsBase}/photos_public.gne?format=rss_200`,
          hint: { key: 'flickr:recent', label: 'Uploads from everyone', format: 'rss' },
        },
        {
          uri: `${feedsBase}/geo`,
          hint: {
            key: 'flickr:recent-geo',
            label: 'Uploads from everyone with location',
            format: 'atom',
          },
        },
        {
          uri: `${feedsBase}/geo?format=rss_200`,
          hint: {
            key: 'flickr:recent-geo',
            label: 'Uploads from everyone with location',
            format: 'rss',
          },
        },
      ]

      expect(flickrHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the tag feeds for an NSID photostream tag page', () => {
      const value = 'https://www.flickr.com/photos/87654321@N07/tags/c%2B%2B/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: `${feedsBase}/photos_public.gne?id=87654321@N07&tags=c%2B%2B`,
          hint: { key: 'flickr:photos-tag', label: 'Tagged photostream', format: 'atom' },
        },
        {
          uri: `${feedsBase}/photos_public.gne?id=87654321@N07&tags=c%2B%2B&format=rss_200`,
          hint: { key: 'flickr:photos-tag', label: 'Tagged photostream', format: 'rss' },
        },
        {
          uri: `${feedsBase}/photos_public.gne?id=87654321@N07`,
          hint: { key: 'flickr:photos', label: 'Photostream', format: 'atom' },
        },
        {
          uri: `${feedsBase}/photos_public.gne?id=87654321@N07&format=rss_200`,
          hint: { key: 'flickr:photos', label: 'Photostream', format: 'rss' },
        },
        {
          uri: `${feedsBase}/forums.gne`,
          hint: { key: 'flickr:forum', label: 'Forum', format: 'atom' },
        },
        {
          uri: `${feedsBase}/forums.gne?format=rss_200`,
          hint: { key: 'flickr:forum', label: 'Forum', format: 'rss' },
        },
        {
          uri: `${feedsBase}/photos_public.gne`,
          hint: { key: 'flickr:recent', label: 'Uploads from everyone', format: 'atom' },
        },
        {
          uri: `${feedsBase}/photos_public.gne?format=rss_200`,
          hint: { key: 'flickr:recent', label: 'Uploads from everyone', format: 'rss' },
        },
        {
          uri: `${feedsBase}/geo`,
          hint: {
            key: 'flickr:recent-geo',
            label: 'Uploads from everyone with location',
            format: 'atom',
          },
        },
        {
          uri: `${feedsBase}/geo?format=rss_200`,
          hint: {
            key: 'flickr:recent-geo',
            label: 'Uploads from everyone with location',
            format: 'rss',
          },
        },
      ]

      expect(flickrHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return empty array for a photostream named by path alias', () => {
      expect(flickrHandler.resolve('https://www.flickr.com/photos/nasacommons', {})).toHaveLength(0)
    })

    it('should return empty array for a URL outside Flickr', () => {
      expect(flickrHandler.resolve('https://example.com/photos/12345678@N00', {})).toHaveLength(0)
    })

    it('should return pool, discussion and location feeds for a group page', () => {
      const value = 'https://www.flickr.com/groups/42097308@N00/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: `${feedsBase}/groups_pool.gne?id=42097308@N00`,
          hint: { key: 'flickr:group-pool', label: 'Group pool', format: 'atom' },
        },
        {
          uri: `${feedsBase}/groups_pool.gne?id=42097308@N00&format=rss_200`,
          hint: { key: 'flickr:group-pool', label: 'Group pool', format: 'rss' },
        },
        {
          uri: `${feedsBase}/photos_public.gne?g=42097308@N00`,
          hint: { key: 'flickr:group-photos', label: 'Group photos', format: 'atom' },
        },
        {
          uri: `${feedsBase}/photos_public.gne?g=42097308@N00&format=rss_200`,
          hint: { key: 'flickr:group-photos', label: 'Group photos', format: 'rss' },
        },
        {
          uri: `${feedsBase}/groups_discuss.gne?id=42097308@N00`,
          hint: { key: 'flickr:group-discuss', label: 'Group discussions', format: 'atom' },
        },
        {
          uri: `${feedsBase}/groups_discuss.gne?id=42097308@N00&format=rss_200`,
          hint: { key: 'flickr:group-discuss', label: 'Group discussions', format: 'rss' },
        },
        {
          uri: `${feedsBase}/geo/?g=42097308@N00`,
          hint: { key: 'flickr:group-geo', label: 'Group pool with location', format: 'atom' },
        },
        {
          uri: `${feedsBase}/geo/?g=42097308@N00&format=rss_200`,
          hint: { key: 'flickr:group-geo', label: 'Group pool with location', format: 'rss' },
        },
        {
          uri: `${feedsBase}/forums.gne`,
          hint: { key: 'flickr:forum', label: 'Forum', format: 'atom' },
        },
        {
          uri: `${feedsBase}/forums.gne?format=rss_200`,
          hint: { key: 'flickr:forum', label: 'Forum', format: 'rss' },
        },
        {
          uri: `${feedsBase}/photos_public.gne`,
          hint: { key: 'flickr:recent', label: 'Uploads from everyone', format: 'atom' },
        },
        {
          uri: `${feedsBase}/photos_public.gne?format=rss_200`,
          hint: { key: 'flickr:recent', label: 'Uploads from everyone', format: 'rss' },
        },
        {
          uri: `${feedsBase}/geo`,
          hint: {
            key: 'flickr:recent-geo',
            label: 'Uploads from everyone with location',
            format: 'atom',
          },
        },
        {
          uri: `${feedsBase}/geo?format=rss_200`,
          hint: {
            key: 'flickr:recent-geo',
            label: 'Uploads from everyone with location',
            format: 'rss',
          },
        },
      ]

      expect(flickrHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the pool and location feeds for a group pool page', () => {
      const value = 'https://www.flickr.com/groups/42097308@N00/pool/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: `${feedsBase}/groups_pool.gne?id=42097308@N00`,
          hint: { key: 'flickr:group-pool', label: 'Group pool', format: 'atom' },
        },
        {
          uri: `${feedsBase}/groups_pool.gne?id=42097308@N00&format=rss_200`,
          hint: { key: 'flickr:group-pool', label: 'Group pool', format: 'rss' },
        },
        {
          uri: `${feedsBase}/photos_public.gne?g=42097308@N00`,
          hint: { key: 'flickr:group-photos', label: 'Group photos', format: 'atom' },
        },
        {
          uri: `${feedsBase}/photos_public.gne?g=42097308@N00&format=rss_200`,
          hint: { key: 'flickr:group-photos', label: 'Group photos', format: 'rss' },
        },
        {
          uri: `${feedsBase}/geo/?g=42097308@N00`,
          hint: { key: 'flickr:group-geo', label: 'Group pool with location', format: 'atom' },
        },
        {
          uri: `${feedsBase}/geo/?g=42097308@N00&format=rss_200`,
          hint: { key: 'flickr:group-geo', label: 'Group pool with location', format: 'rss' },
        },
        {
          uri: `${feedsBase}/forums.gne`,
          hint: { key: 'flickr:forum', label: 'Forum', format: 'atom' },
        },
        {
          uri: `${feedsBase}/forums.gne?format=rss_200`,
          hint: { key: 'flickr:forum', label: 'Forum', format: 'rss' },
        },
        {
          uri: `${feedsBase}/photos_public.gne`,
          hint: { key: 'flickr:recent', label: 'Uploads from everyone', format: 'atom' },
        },
        {
          uri: `${feedsBase}/photos_public.gne?format=rss_200`,
          hint: { key: 'flickr:recent', label: 'Uploads from everyone', format: 'rss' },
        },
        {
          uri: `${feedsBase}/geo`,
          hint: {
            key: 'flickr:recent-geo',
            label: 'Uploads from everyone with location',
            format: 'atom',
          },
        },
        {
          uri: `${feedsBase}/geo?format=rss_200`,
          hint: {
            key: 'flickr:recent-geo',
            label: 'Uploads from everyone with location',
            format: 'rss',
          },
        },
      ]

      expect(flickrHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the discussion and site-wide feeds for a group discuss page', () => {
      const value = 'https://www.flickr.com/groups/42097308@N00/discuss/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: `${feedsBase}/groups_discuss.gne?id=42097308@N00`,
          hint: { key: 'flickr:group-discuss', label: 'Group discussions', format: 'atom' },
        },
        {
          uri: `${feedsBase}/groups_discuss.gne?id=42097308@N00&format=rss_200`,
          hint: { key: 'flickr:group-discuss', label: 'Group discussions', format: 'rss' },
        },
        {
          uri: `${feedsBase}/forums.gne`,
          hint: { key: 'flickr:forum', label: 'Forum', format: 'atom' },
        },
        {
          uri: `${feedsBase}/forums.gne?format=rss_200`,
          hint: { key: 'flickr:forum', label: 'Forum', format: 'rss' },
        },
        {
          uri: `${feedsBase}/photos_public.gne`,
          hint: { key: 'flickr:recent', label: 'Uploads from everyone', format: 'atom' },
        },
        {
          uri: `${feedsBase}/photos_public.gne?format=rss_200`,
          hint: { key: 'flickr:recent', label: 'Uploads from everyone', format: 'rss' },
        },
        {
          uri: `${feedsBase}/geo`,
          hint: {
            key: 'flickr:recent-geo',
            label: 'Uploads from everyone with location',
            format: 'atom',
          },
        },
        {
          uri: `${feedsBase}/geo?format=rss_200`,
          hint: {
            key: 'flickr:recent-geo',
            label: 'Uploads from everyone with location',
            format: 'rss',
          },
        },
      ]

      expect(flickrHandler.resolve(value, {})).toEqual(expected)
    })

    it('should return the forum feed for a help forum page', () => {
      const value = 'https://www.flickr.com/help/forum/en-us/'
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: `${feedsBase}/forums.gne`,
          hint: { key: 'flickr:forum', label: 'Forum', format: 'atom' },
        },
        {
          uri: `${feedsBase}/forums.gne?format=rss_200`,
          hint: { key: 'flickr:forum', label: 'Forum', format: 'rss' },
        },
        {
          uri: `${feedsBase}/photos_public.gne`,
          hint: { key: 'flickr:recent', label: 'Uploads from everyone', format: 'atom' },
        },
        {
          uri: `${feedsBase}/photos_public.gne?format=rss_200`,
          hint: { key: 'flickr:recent', label: 'Uploads from everyone', format: 'rss' },
        },
        {
          uri: `${feedsBase}/geo`,
          hint: {
            key: 'flickr:recent-geo',
            label: 'Uploads from everyone with location',
            format: 'atom',
          },
        },
        {
          uri: `${feedsBase}/geo?format=rss_200`,
          hint: {
            key: 'flickr:recent-geo',
            label: 'Uploads from everyone with location',
            format: 'rss',
          },
        },
      ]

      expect(flickrHandler.resolve(value, {})).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the favorites hint for a favorites feed naming the user by nsid', () => {
      const value =
        'https://api.flickr.com/services/feeds/photos_faves.gne?format=rss_200&lang=en-us&nsid=24662369%40N07'
      const expected: DiscoverUriHint = { key: 'flickr:faves', label: 'Favorites', format: 'rss' }

      expect(flickrHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })

  describe('own feeds through the Platform method', () => {
    it('should return a photostream feed on the API host as itself', async () => {
      const value =
        'https://api.flickr.com/services/feeds/photos_public.gne?format=atom&id=24662369%40N07&lang=en-us'
      const options = {
        ...defaultPlatformOptions,
        handlers: [flickrHandler],
        baseUrl: value,
      }
      const expected: Array<DiscoverUriEntry> = [
        {
          uri: 'https://api.flickr.com/services/feeds/photos_public.gne?format=atom&id=24662369%40N07&lang=en-us',
          hint: { key: 'flickr:photos', label: 'Photostream', format: 'atom' },
        },
      ]

      expect(await discoverUrisFromPlatform(undefined, undefined, options)).toEqual(expected)
    })
  })
})
