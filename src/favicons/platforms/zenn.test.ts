import { describe, expect, it } from 'bun:test'
import type { DiscoverFetchFn } from '../../common/types.js'
import { zennHandler } from './zenn.js'

const createPage = (image: string): string => {
  return `<html><head><meta property="og:image" content="${image}" data-next-head=""/></head></html>`
}

const createMockFetch = (responses: Record<string, string>): DiscoverFetchFn => {
  return async (url: string) => ({
    headers: new Headers(),
    body: responses[url] ?? '',
    url,
    status: url in responses ? 200 : 404,
    statusText: url in responses ? 'OK' : 'Not Found',
  })
}

describe('zennHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://zenn.dev/alice'],
      [true, 'https://www.zenn.dev/alice'],
      [true, 'https://zenn.dev/topics/rust'],
      [true, 'https://zenn.dev/Topics/rust'],
      [true, 'https://zenn.dev/topics/rust/feed'],
      [true, 'https://zenn.dev/p/team_zenn'],
      [true, 'https://zenn.dev/P/team_zenn'],
      [false, 'https://zenn.dev/alice/articles/intro-to-rust'],
      [false, 'https://zenn.dev/scraps/5a3b9c1d2e'],
      [false, 'https://zenn.dev/'],
    ]

    it.each(values)('should return %s for %s', (expected, url) => {
      expect(zennHandler.match(url)).toBe(expected)
    })
  })

  describe('resolve', () => {
    describe('happy paths', () => {
      it('should return avatar from profile page', async () => {
        const content = createPage('https://static.zenn.studio/user-upload/avatar/9965dabc76.jpeg')
        const expected = [{ uri: 'https://static.zenn.studio/user-upload/avatar/9965dabc76.jpeg' }]

        expect(await zennHandler.resolve('https://zenn.dev/alice', content)).toEqual(expected)
      })

      it('should return avatar from publication page', async () => {
        const content = createPage('https://static.zenn.studio/user-upload/avatar/6399678e6b.jpeg')
        const expected = [{ uri: 'https://static.zenn.studio/user-upload/avatar/6399678e6b.jpeg' }]

        expect(await zennHandler.resolve('https://zenn.dev/p/acme', content)).toEqual(expected)
      })

      it('should return image from topic page', async () => {
        const content = createPage('https://static.zenn.studio/user-upload/topics/ba09661577.png')
        const expected = [{ uri: 'https://static.zenn.studio/user-upload/topics/ba09661577.png' }]

        expect(await zennHandler.resolve('https://zenn.dev/topics/rust', content)).toEqual(expected)
      })
    })

    describe('sad paths', () => {
      it('should return empty array without the page, even with a fetch function', async () => {
        const mockFetch = createMockFetch({
          'https://zenn.dev/alice': createPage(
            'https://static.zenn.studio/user-upload/avatar/9965dabc76.jpeg',
          ),
        })
        const result = await zennHandler.resolve(
          'https://zenn.dev/alice',
          undefined,
          undefined,
          mockFetch,
        )

        expect(result).toHaveLength(0)
      })

      it('should return empty array for the logo served by a missing publication', async () => {
        const content = createPage('https://static.zenn.studio/images/logo-only-dark.png')

        expect(await zennHandler.resolve('https://zenn.dev/p/acme', content)).toHaveLength(0)
      })

      it('should return empty array for the logo served by a missing publication with a capitalized images segment', async () => {
        const content = createPage('https://static.zenn.studio/Images/logo-only-dark.png')

        expect(await zennHandler.resolve('https://zenn.dev/p/acme', content)).toHaveLength(0)
      })

      it('should return empty array for the placeholder of a topic without image', async () => {
        const content = createPage('https://zenn.dev/images/topic.png')

        expect(await zennHandler.resolve('https://zenn.dev/topics/rust', content)).toHaveLength(0)
      })

      it('should return empty array when og:image is missing', async () => {
        const content = '<html><head><title>alice | Zenn</title></head></html>'

        expect(await zennHandler.resolve('https://zenn.dev/alice', content)).toHaveLength(0)
      })

      it('should return empty array when og:image is empty', async () => {
        const content = createPage('')

        expect(await zennHandler.resolve('https://zenn.dev/alice', content)).toHaveLength(0)
      })

      it('should keep an og:image that is not an absolute URL as it is', async () => {
        const content = createPage('avatar.jpeg')
        const expected = [{ uri: 'avatar.jpeg' }]

        expect(await zennHandler.resolve('https://zenn.dev/alice', content)).toEqual(expected)
      })

      it('should return empty array when neither content nor fetchFn is provided', async () => {
        expect(await zennHandler.resolve('https://zenn.dev/alice')).toHaveLength(0)
      })

      it('should return empty array when fetch throws', async () => {
        const mockFetch: DiscoverFetchFn = () => {
          throw new Error('Network error')
        }
        const result = await zennHandler.resolve(
          'https://zenn.dev/alice',
          undefined,
          undefined,
          mockFetch,
        )

        expect(result).toHaveLength(0)
      })
    })
  })
})
