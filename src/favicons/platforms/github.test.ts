import { describe, expect, it } from 'bun:test'
import { githubHandler } from './github.js'

describe('githubHandler', () => {
  describe('match', () => {
    it('should match a profile page', () => {
      expect(githubHandler.match('https://github.com/octocat')).toBe(true)
    })
  })

  describe('resolve', () => {
    it('should resolve user avatar from user URL', () => {
      const expected = [{ uri: 'https://github.com/octocat.png' }]

      expect(githubHandler.resolve('https://github.com/octocat')).toEqual(expected)
    })

    it('should keep a plus in the owner as written', () => {
      const value = 'https://github.com/alice+bob'
      const expected = [{ uri: 'https://github.com/alice+bob.png' }]

      expect(githubHandler.resolve(value)).toEqual(expected)
    })

    it('should resolve the organization avatar from an organization discussions page', () => {
      const value = 'https://github.com/orgs/acme/discussions'
      const expected = [{ uri: 'https://github.com/acme.png' }]

      expect(githubHandler.resolve(value)).toEqual(expected)
    })
  })
})
