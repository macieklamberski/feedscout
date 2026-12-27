import { describe, expect, it } from 'bun:test'
import type { DiscoverUriHint } from '../../common/types.js'
import { pypiHandler } from './pypi.js'

describe('pypiHandler', () => {
  describe('match', () => {
    it('should match a project page', () => {
      expect(pypiHandler.match('https://pypi.org/project/example-package/')).toBe(true)
    })

    it('should not match other hosts', () => {
      expect(pypiHandler.match('https://example.com/project/example-package/')).toBe(false)
    })
  })

  describe('resolve', () => {
    it('should return the releases and site-wide feeds for a project page', () => {
      const value = 'https://pypi.org/project/example-package/'
      const expected = [
        {
          uri: 'https://pypi.org/rss/project/example-package/releases.xml',
          hint: { key: 'pypi:releases', label: 'Releases' },
        },
        {
          uri: 'https://pypi.org/rss/packages.xml',
          hint: { key: 'pypi:new-packages', label: 'New packages' },
        },
        {
          uri: 'https://pypi.org/rss/updates.xml',
          hint: { key: 'pypi:updates', label: 'Recent updates' },
        },
      ]

      expect(pypiHandler.resolve(value)).toEqual(expected)
    })

    it('should return the site-wide feeds for the home page', () => {
      const value = 'https://pypi.org/'
      const expected = [
        {
          uri: 'https://pypi.org/rss/packages.xml',
          hint: { key: 'pypi:new-packages', label: 'New packages' },
        },
        {
          uri: 'https://pypi.org/rss/updates.xml',
          hint: { key: 'pypi:updates', label: 'Recent updates' },
        },
      ]

      expect(pypiHandler.resolve(value)).toEqual(expected)
    })
  })

  describe('getFeedHint', () => {
    it('should return the releases hint for a project releases feed', () => {
      const value = 'https://pypi.org/rss/project/md5util/releases.xml'
      const expected: DiscoverUriHint = { key: 'pypi:releases', label: 'Releases' }

      expect(pypiHandler.getFeedHint?.(value)).toEqual(expected)
    })
  })
})
