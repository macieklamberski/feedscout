import { describe, expect, it } from 'bun:test'
import { zennHandler } from './zenn.js'

const createPage = (image: string): string => {
  return `<html><head><meta property="og:image" content="${image}" data-next-head=""/></head></html>`
}

describe('zennHandler', () => {
  describe('match', () => {
    const values: Array<[boolean, string]> = [
      [true, 'https://zenn.dev/alice'],
      [true, 'https://zenn.dev/topics/rust'],
      [true, 'https://zenn.dev/p/team_zenn'],
      [false, 'https://zenn.dev/alice/articles/intro-to-rust'],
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
    })

    describe('sad paths', () => {
      it('should return empty array for the logo served by a missing publication', async () => {
        const content = createPage('https://static.zenn.studio/images/logo-only-dark.png')

        expect(await zennHandler.resolve('https://zenn.dev/p/acme', content)).toHaveLength(0)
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
    })
  })
})
