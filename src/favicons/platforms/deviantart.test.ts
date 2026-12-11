import { describe, expect, it } from 'bun:test'
import { deviantartHandler } from './deviantart.js'

describe('deviantartHandler', () => {
  describe('match', () => {
    it('should match profile URLs', () => {
      expect(deviantartHandler.match('https://www.deviantart.com/artistname', {})).toBe(true)
    })

    it('should not match tag pages', () => {
      expect(deviantartHandler.match('https://www.deviantart.com/tag/photography', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should resolve user avatar with 3 URI alternatives', () => {
      const expected = [
        { uri: 'https://a.deviantart.net/avatars-big/a/r/artistname.jpg' },
        { uri: 'https://a.deviantart.net/avatars-big/a/r/artistname.gif' },
        { uri: 'https://a.deviantart.net/avatars-big/a/r/artistname.png' },
      ]

      expect(deviantartHandler.resolve('https://www.deviantart.com/artistname', {})).toEqual(
        expected,
      )
    })

    it('should normalize username to lowercase', () => {
      const expected = [
        { uri: 'https://a.deviantart.net/avatars-big/a/r/artistname.jpg' },
        { uri: 'https://a.deviantart.net/avatars-big/a/r/artistname.gif' },
        { uri: 'https://a.deviantart.net/avatars-big/a/r/artistname.png' },
      ]

      expect(deviantartHandler.resolve('https://www.deviantart.com/ArtistName', {})).toEqual(
        expected,
      )
    })

    it('should return empty array for single-char username', () => {
      expect(deviantartHandler.resolve('https://www.deviantart.com/x', {})).toHaveLength(0)
    })

    it('should return empty array for the daily deviations page', () => {
      const entries = deviantartHandler.resolve('https://www.deviantart.com/daily-deviations', {})

      expect(entries).toHaveLength(0)
    })
  })
})
