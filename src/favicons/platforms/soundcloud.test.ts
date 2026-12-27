import { describe, expect, it } from 'bun:test'
import { soundcloudHandler } from './soundcloud.js'

const profileHtml = `
  <head>
    <meta property="og:type" content="music.musician">
    <meta
      property="og:image"
      content="https://i1.sndcdn.com/avatars-000012345678-abcdef-t500x500.jpg"
    >
    <meta property="og:image:width" content="500">
    <meta property="og:image:height" content="500">
  </head>
`

describe('soundcloudHandler', () => {
  describe('resolve', () => {
    it('should return avatar from profile page', () => {
      const expected = [{ uri: 'https://i1.sndcdn.com/avatars-000012345678-abcdef-t500x500.jpg' }]

      const entries = soundcloudHandler.resolve('https://soundcloud.com/alice', {
        content: profileHtml,
      })

      expect(entries).toEqual(expected)
    })

    it('should return avatar when content comes before property', () => {
      const value = `
        <meta
          content="https://i1.sndcdn.com/avatars-000012345678-abcdef-t500x500.jpg"
          property="og:image"
        >
      `
      const expected = [{ uri: 'https://i1.sndcdn.com/avatars-000012345678-abcdef-t500x500.jpg' }]

      expect(soundcloudHandler.resolve('https://soundcloud.com/alice', { content: value })).toEqual(
        expected,
      )
    })

    it('should return empty array when og:image is missing', () => {
      const value = '<head><meta property="og:type" content="music.musician"></head>'

      const entries = soundcloudHandler.resolve('https://soundcloud.com/alice', { content: value })

      expect(entries).toHaveLength(0)
    })

    it('should return empty array when og:image is not an avatar', () => {
      const value = `
        <meta
          property="og:image"
          content="https://i1.sndcdn.com/artworks-000098765432-ghijkl-t500x500.jpg"
        >
      `

      const entries = soundcloudHandler.resolve('https://soundcloud.com/alice', { content: value })

      expect(entries).toHaveLength(0)
    })

    it('should return empty array when og:image is the default avatar', () => {
      const value = `
        <meta
          property="og:image"
          content="https://a1.sndcdn.com/images/default_avatar_large.png"
        >
      `

      const entries = soundcloudHandler.resolve('https://soundcloud.com/alice', { content: value })

      expect(entries).toHaveLength(0)
    })

    it('should return the avatar for a protocol-relative og:image', () => {
      const value = `
        <meta
          property="og:image"
          content="//i1.sndcdn.com/avatars-000012345678-abcdef-t500x500.jpg"
        >
      `
      const expected = [{ uri: 'https://i1.sndcdn.com/avatars-000012345678-abcdef-t500x500.jpg' }]

      const entries = soundcloudHandler.resolve('https://soundcloud.com/alice', { content: value })

      expect(entries).toEqual(expected)
    })

    it('should return empty array when content is missing', () => {
      expect(soundcloudHandler.resolve('https://soundcloud.com/alice')).toHaveLength(0)
    })
  })
})
