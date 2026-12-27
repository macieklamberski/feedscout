import { describe, expect, it } from 'bun:test'
import { togetterHandler } from './togetter.js'

const createProfilePage = (image: string): string => {
  const jsonLd = JSON.stringify([
    {
      '@context': 'https://schema.org',
      '@type': 'ProfilePage',
      url: 'https://togetter.com/id/example',
      mainEntity: {
        '@type': 'Person',
        url: 'https://togetter.com/id/example',
        name: 'Example (@example)',
        image,
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [],
    },
  ])

  return `<html><head><script type="application/ld+json">${jsonLd}</script></head></html>`
}

describe('togetterHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://togetter.com/id/example'],
      [false, 'https://togetter.com/li/123456'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(togetterHandler.match(url)).toBe(expected)
    })
  })

  describe('resolve', () => {
    describe('happy paths', () => {
      it('should return the 400x400 avatar from the ProfilePage JSON-LD', () => {
        const value = createProfilePage('https://pbs.twimg.com/profile_images/123/abc_normal.jpg')
        const expected = [{ uri: 'https://pbs.twimg.com/profile_images/123/abc_400x400.jpg' }]

        const entries = togetterHandler.resolve('https://togetter.com/id/example', {
          content: value,
        })

        expect(entries).toEqual(expected)
      })

      it('should return the 400x400 avatar for a protocol-relative image', () => {
        const value = createProfilePage('//pbs.twimg.com/profile_images/123/abc_normal.jpg')
        const expected = [{ uri: 'https://pbs.twimg.com/profile_images/123/abc_400x400.jpg' }]

        const entries = togetterHandler.resolve('https://togetter.com/id/example', {
          content: value,
        })

        expect(entries).toEqual(expected)
      })

      it('should return the avatar from a JSON-LD script with another attribute', () => {
        const jsonLd = JSON.stringify({
          '@type': 'ProfilePage',
          mainEntity: {
            '@type': 'Person',
            image: 'https://pbs.twimg.com/profile_images/123/abc_normal.png',
          },
        })
        const value = `
          <script
            type="application/ld+json"
            data-next-head=""
          >${jsonLd}</script>
        `
        const expected = [{ uri: 'https://pbs.twimg.com/profile_images/123/abc_400x400.png' }]

        const entries = togetterHandler.resolve('https://togetter.com/id/example', {
          content: value,
        })

        expect(entries).toEqual(expected)
      })

      it('should return the avatar from a single JSON-LD object', () => {
        const jsonLd = JSON.stringify({
          '@type': 'ProfilePage',
          mainEntity: {
            '@type': 'Person',
            image: 'https://pbs.twimg.com/profile_images/123/abc_normal.png',
          },
        })
        const value = `<script type="application/ld+json">${jsonLd}</script>`
        const expected = [{ uri: 'https://pbs.twimg.com/profile_images/123/abc_400x400.png' }]

        const entries = togetterHandler.resolve('https://togetter.com/id/example', {
          content: value,
        })

        expect(entries).toEqual(expected)
      })
    })

    describe('sad paths', () => {
      it('should return empty array without content', () => {
        expect(togetterHandler.resolve('https://togetter.com/id/example')).toHaveLength(0)
      })

      it('should return empty array without JSON-LD', () => {
        const value = '<html><head><title>Example</title></head></html>'

        const entries = togetterHandler.resolve('https://togetter.com/id/example', {
          content: value,
        })

        expect(entries).toHaveLength(0)
      })

      it('should return empty array for invalid JSON-LD', () => {
        const value = '<script type="application/ld+json">{not json</script>'

        const entries = togetterHandler.resolve('https://togetter.com/id/example', {
          content: value,
        })

        expect(entries).toHaveLength(0)
      })

      it('should return empty array when mainEntity has no image', () => {
        const jsonLd = JSON.stringify({
          '@type': 'ProfilePage',
          mainEntity: { '@type': 'Person' },
        })
        const value = `<script type="application/ld+json">${jsonLd}</script>`

        const entries = togetterHandler.resolve('https://togetter.com/id/example', {
          content: value,
        })

        expect(entries).toHaveLength(0)
      })

      it('should return empty array when no item is a ProfilePage', () => {
        const jsonLd = JSON.stringify({
          '@type': 'Article',
          mainEntity: {
            '@type': 'Person',
            image: 'https://pbs.twimg.com/profile_images/123/abc_normal.jpg',
          },
        })
        const value = `<script type="application/ld+json">${jsonLd}</script>`

        const entries = togetterHandler.resolve('https://togetter.com/id/example', {
          content: value,
        })

        expect(entries).toHaveLength(0)
      })
    })

    describe('edge cases', () => {
      it('should return the image unchanged when it has no size suffix', () => {
        const value = createProfilePage('https://pbs.twimg.com/profile_images/123/abc.jpg')
        const expected = [{ uri: 'https://pbs.twimg.com/profile_images/123/abc.jpg' }]

        const entries = togetterHandler.resolve('https://togetter.com/id/example', {
          content: value,
        })

        expect(entries).toEqual(expected)
      })

      it('should read the ProfilePage after an invalid JSON-LD block', () => {
        const profilePage = createProfilePage(
          'https://pbs.twimg.com/profile_images/123/abc_normal.jpg',
        )
        const value = `<script type="application/ld+json">{not json</script>${profilePage}`
        const expected = [{ uri: 'https://pbs.twimg.com/profile_images/123/abc_400x400.jpg' }]

        const entries = togetterHandler.resolve('https://togetter.com/id/example', {
          content: value,
        })

        expect(entries).toEqual(expected)
      })
    })
  })
})
