import { describe, expect, it } from 'bun:test'
import { bitchuteHandler } from './bitchute.js'

const channelHtml = `
  <html>
    <head>
      <meta
        property="og:image"
        content="https://static-3.bitchute.com/live/channel_images/aBcDeFgH1234/xYz987_large.jpg"
      >
    </head>
  </html>
`

describe('bitchuteHandler', () => {
  describe('match', () => {
    it('should match channel URLs', () => {
      expect(bitchuteHandler.match('https://www.bitchute.com/channel/example/')).toBe(true)
    })

    it('should not match video pages', () => {
      expect(bitchuteHandler.match('https://www.bitchute.com/video/aBcDeFgH1234/')).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return medium channel image from og:image', async () => {
      const result = await bitchuteHandler.resolve('https://www.bitchute.com/channel/example/', {
        content: channelHtml,
      })
      const expected = [
        {
          uri: 'https://static-3.bitchute.com/live/channel_images/aBcDeFgH1234/xYz987_medium.jpg',
        },
      ]

      expect(result).toEqual(expected)
    })

    it('should return empty array for generic sharing image', async () => {
      const value =
        '<meta property="og:image" content="https://bcfiles.bitchute.com/img/share/bc-sharing.webp">'
      const result = await bitchuteHandler.resolve('https://www.bitchute.com/channel/unknown/', {
        content: value,
      })

      expect(result).toHaveLength(0)
    })

    it('should return empty array for a protocol-relative generic sharing image', async () => {
      const value =
        '<meta property="og:image" content="//bcfiles.bitchute.com/img/share/bc-sharing.webp">'
      const result = await bitchuteHandler.resolve('https://www.bitchute.com/channel/unknown/', {
        content: value,
      })

      expect(result).toHaveLength(0)
    })

    it('should return an og:image outside the channel images as it is', async () => {
      const value =
        '<meta property="og:image" content="https://static-3.bitchute.com/live/cover_images/abc.jpg">'
      const result = await bitchuteHandler.resolve('https://www.bitchute.com/channel/example/', {
        content: value,
      })
      const expected = [{ uri: 'https://static-3.bitchute.com/live/cover_images/abc.jpg' }]

      expect(result).toEqual(expected)
    })

    it('should return empty array when og:image is missing', async () => {
      const result = await bitchuteHandler.resolve('https://www.bitchute.com/channel/example/', {
        content: '<html><head></head></html>',
      })

      expect(result).toHaveLength(0)
    })

    it('should return empty array when content is not provided', async () => {
      const result = await bitchuteHandler.resolve('https://www.bitchute.com/channel/example/')

      expect(result).toHaveLength(0)
    })
  })
})
