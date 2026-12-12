import { describe, expect, it } from 'bun:test'
import { microblogHandler } from './microblog.js'

describe('microblogHandler', () => {
  describe('match', () => {
    it('should match a blog page', () => {
      expect(microblogHandler.match('https://example.micro.blog', {})).toBe(true)
    })

    it('should not match the micro.blog apex', () => {
      expect(microblogHandler.match('https://micro.blog/example', {})).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should resolve the avatar from the blog home page', () => {
      const expected = [{ uri: 'https://micro.blog/example/avatar.jpg' }]

      expect(microblogHandler.resolve('https://example.micro.blog', {})).toEqual(expected)
    })

    it('should return empty array for the micro.blog apex', () => {
      expect(microblogHandler.resolve('https://micro.blog/example', {})).toHaveLength(0)
    })
  })
})
