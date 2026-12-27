import { describe, expect, it } from 'bun:test'
import type { DiscoverUriEntry, DiscoverUriHint } from '../../common/types.js'
import { flickrHandler } from './flickr.js'

const feedsBase = 'https://www.flickr.com/services/feeds'
const memberHtml = `
  <script>
    modelExport: {"photo-models":[{"data":{"ownerNsid":"12345678@N00","faveCount":161}}],
    "person-relationship-models":[{"data":{"pathAlias":"alice","id":"87654321@N07"}}]}
  </script>
`
const albumHtml = `
  <link rel="canonical" href="https://www.flickr.com/photos/alice/albums/72157625096855580/">
  <link rel="alternate" type="application/atom+xml" href="/services/feeds/photoset.gne?nsid&#x3D;87654321@N07&amp;set&#x3D;72157625096855580&amp;lang&#x3D;en-us&amp;format&#x3D;atom">
  <a href="/photos/12345678@N00/">Bob</a>
`
const groupHtml = `
  <link rel="alternate" type="application/atom+xml" href="https://www.flickr.com/services/feeds/groups_discuss.gne?id=16978849@N00&amp;lang=en-us&amp;format=atom">
  <a href="/photos/12345678@N00/">Bob</a>
`

describe('flickrHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://flickr.com/photos/tags/cats'],
      [true, 'https://www.flickr.com/photos/87654321@N07'],
      [false, 'https://www.flickr.com/photos/alice'],
      [true, 'https://www.flickr.com/groups/42097308@N00/'],
      [false, 'https://www.flickr.com/groups/flickrcentral/'],
      [false, 'https://www.flickr.com/groups/flickrcentral/pool/'],
      [false, 'https://www.flickr.com/groups/flickrcentral/discuss/'],
      [false, 'https://www.flickr.com/photos/tags/'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(flickrHandler.match(url)).toBe(expected)
    })

    it('should return true for a member alias whose page names the NSID', () => {
      const value = 'https://www.flickr.com/people/alice/'

      expect(flickrHandler.match(value, { content: memberHtml })).toBe(true)
    })

    it('should return true for a group alias whose page names the NSID', () => {
      const value = 'https://www.flickr.com/groups/blackandwhite/'

      expect(flickrHandler.match(value, { content: groupHtml })).toBe(true)
    })

    it('should return false for an alias whose page names only another member', () => {
      const value = 'https://www.flickr.com/people/carol/'

      expect(flickrHandler.match(value, { content: memberHtml })).toBe(false)
    })
  })

  describe('resolve', () => {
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

      expect(flickrHandler.resolve(value)).toEqual(expected)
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

      expect(flickrHandler.resolve(value)).toEqual(expected)
    })

    it('should build the photostream feed from the NSID beside the alias', async () => {
      const value = 'https://www.flickr.com/people/alice/'
      const expected: DiscoverUriEntry = {
        uri: `${feedsBase}/photos_public.gne?id=87654321@N07`,
        hint: { key: 'flickr:photos', label: 'Photostream', format: 'atom' },
      }
      const [photosFeed] = await flickrHandler.resolve(value, { content: memberHtml })

      expect(photosFeed).toEqual(expected)
    })

    it('should match an alias the url writes in another case', async () => {
      const value = 'https://www.flickr.com/photos/Alice/'
      const expected: DiscoverUriEntry = {
        uri: `${feedsBase}/photos_public.gne?id=87654321@N07`,
        hint: { key: 'flickr:photos', label: 'Photostream', format: 'atom' },
      }
      const [photosFeed] = await flickrHandler.resolve(value, { content: memberHtml })

      expect(photosFeed).toEqual(expected)
    })

    it('should build the album feed from the NSID of the feed the page links', async () => {
      const value = 'https://www.flickr.com/photos/alice/albums/72157625096855580/'
      const expected: DiscoverUriEntry = {
        uri: `${feedsBase}/photoset.gne?nsid=87654321@N07&set=72157625096855580`,
        hint: { key: 'flickr:photoset', label: 'Album', format: 'atom' },
      }
      const [albumFeed] = await flickrHandler.resolve(value, { content: albumHtml })

      expect(albumFeed).toEqual(expected)
    })

    it('should build the group feeds from the NSID of the feed the page links', async () => {
      const value = 'https://www.flickr.com/groups/blackandwhite/'
      const expected: DiscoverUriEntry = {
        uri: `${feedsBase}/groups_pool.gne?id=16978849@N00`,
        hint: { key: 'flickr:group-pool', label: 'Group pool', format: 'atom' },
      }
      const [poolFeed] = await flickrHandler.resolve(value, { content: groupHtml })

      expect(poolFeed).toEqual(expected)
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

      expect(flickrHandler.resolve(value)).toEqual(expected)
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

      expect(flickrHandler.resolve(value)).toEqual(expected)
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

      expect(flickrHandler.resolve(value)).toEqual(expected)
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

      expect(flickrHandler.resolve(value)).toEqual(expected)
    })

    it('should return empty array for a photostream named by path alias', () => {
      expect(flickrHandler.resolve('https://www.flickr.com/photos/nasacommons')).toHaveLength(0)
    })

    it('should return empty array for a group named by path alias', () => {
      expect(flickrHandler.resolve('https://www.flickr.com/groups/flickrcentral/')).toHaveLength(0)
    })

    it('should return empty array for a URL outside Flickr', () => {
      expect(flickrHandler.resolve('https://example.com/photos/12345678@N00')).toHaveLength(0)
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

      expect(flickrHandler.resolve(value)).toEqual(expected)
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

      expect(flickrHandler.resolve(value)).toEqual(expected)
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

      expect(flickrHandler.resolve(value)).toEqual(expected)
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

      expect(flickrHandler.resolve(value)).toEqual(expected)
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
})
